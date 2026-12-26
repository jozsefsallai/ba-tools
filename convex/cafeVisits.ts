import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import {
  MAX_FURNITURE_COUNT,
  MAX_PINNED_STUDENTS,
  MAX_VISITORS,
  MAX_VISITS_PER_SAVE,
} from "@/lib/cafe-visits/cafes";
import {
  CAFE_DAY_MS,
  cafeDayStart,
  cafeMonthStart,
  FIRST_CAFE_CYCLE,
  isCafeCycleStart,
  nextCafeMonthStart,
} from "@/lib/cafe-visits/cycles";
import {
  buildCafeMonth,
  type CafeMonth,
  type CafeVisitRecord,
  cafeMonthTotalsOf,
  combineCafeMonths,
  pickStudentMonth,
} from "@/lib/cafe-visits/statistics";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { authenticatedMutation, authenticatedQuery } from "./lib/auth";
import { invalid, notFound } from "./lib/errors";
import {
  assertIdentityUnchanged,
  moveToGameAccount,
  resolveNewRecord,
} from "./lib/gameAccounts";
import { type AuthenticatedCtx, getOwnDoc } from "./lib/ownership";
import {
  cafeAccountArgs,
  cafeFurnitureArgs,
  cafeInviteArgs,
  cafeVisitArgs,
  gameAccountChange,
} from "./lib/validators";
import { cafeNumber } from "./schema";

const MAX_FURNITURE_STUDENTS = 20;
const MAX_COMPARED_STUDENTS = 50;
const DELETE_BATCH_SIZE = 500;

const CLOCK_SKEW_MS = 60_000;

const ACCOUNT_NOT_FOUND = "Cafe account not found.";
const PLACEMENT_NOT_FOUND = "Furniture placement not found.";

type Account = Doc<"cafeAccount">;

type FurnitureInput = Pick<
  Doc<"cafeFurniture">,
  "count" | "placedOn" | "removedOn" | "studentIds"
>;

type PlacedTime = Pick<FurnitureInput, "placedOn" | "removedOn">;

const cafeRangeArgs = {
  cafe: v.optional(cafeNumber),
  from: v.optional(v.number()),
  to: v.optional(v.number()),
};

const furnitureStudentIds = v.array(v.string());

async function assertAccount(
  ctx: AuthenticatedCtx,
  accountId: Id<"cafeAccount">,
) {
  return await getOwnDoc(ctx, accountId, ACCOUNT_NOT_FOUND);
}

function getAccountSortOrder(
  account: Pick<Account, "_creationTime" | "sortOrder">,
) {
  return account.sortOrder ?? -account._creationTime;
}

async function getUserAccounts(ctx: AuthenticatedCtx) {
  return await ctx.db
    .query("cafeAccount")
    .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
    .collect();
}

function firstSortOrder(accounts: Account[]) {
  const active = accounts.filter((account) => !account.archived);

  return active.length ? Math.min(...active.map(getAccountSortOrder)) - 1 : 0;
}

function assertName(name: string) {
  if (name.trim() === "") {
    throw invalid("Account name can't be empty.");
  }
}

function assertCycle(cycleStart: number, field: string) {
  if (!isCafeCycleStart(cycleStart)) {
    throw invalid(
      `\`${field}\` must be the start of a visit cycle (04:00 or 16:00 JST).`,
    );
  }

  if (cycleStart < FIRST_CAFE_CYCLE) {
    throw invalid(`\`${field}\` can't be before the game's release.`);
  }

  if (cycleStart > Date.now() + CLOCK_SKEW_MS) {
    throw invalid(`\`${field}\` can't be a cycle that hasn't started.`);
  }
}

function assertPinnedStudents(studentIds: string[]) {
  if (studentIds.length > MAX_PINNED_STUDENTS) {
    throw invalid(`At most ${MAX_PINNED_STUDENTS} students can be pinned.`);
  }

  if (studentIds.some((id) => id.trim() === "")) {
    throw invalid("Student ids can't be empty.");
  }

  if (new Set(studentIds).size !== studentIds.length) {
    throw invalid("A student can only be pinned once.");
  }
}

function assertVisit({ cycleStart, studentIds }: CafeVisitRecord) {
  assertCycle(cycleStart, "cycleStart");

  if (studentIds.length === 0 || studentIds.length > MAX_VISITORS) {
    throw invalid(`A cafe has 1 to ${MAX_VISITORS} visitors per cycle.`);
  }

  if (studentIds.some((id) => id.trim() === "")) {
    throw invalid("Student ids can't be empty.");
  }

  if (new Set(studentIds).size !== studentIds.length) {
    throw invalid("A student can only visit once per cycle.");
  }
}

function assertFurniture({
  count,
  placedOn,
  removedOn,
  studentIds,
}: FurnitureInput) {
  if (
    studentIds.length === 0 ||
    studentIds.length > MAX_FURNITURE_STUDENTS ||
    studentIds.some((id) => id.trim() === "") ||
    new Set(studentIds).size !== studentIds.length
  ) {
    throw invalid("`studentIds` must be the piece's students.");
  }

  if (!Number.isInteger(count) || count < 1 || count > MAX_FURNITURE_COUNT) {
    throw invalid(`Count must be an integer from 1 to ${MAX_FURNITURE_COUNT}.`);
  }

  assertCycle(placedOn, "placedOn");

  if (removedOn === undefined) {
    return;
  }

  assertCycle(removedOn, "removedOn");

  if (removedOn <= placedOn) {
    throw invalid("`removedOn` must be after `placedOn`.");
  }
}

async function getAccountFurniture(
  ctx: QueryCtx,
  accountId: Id<"cafeAccount">,
) {
  const placements = await ctx.db
    .query("cafeFurniture")
    .withIndex("by_cafeAccountId", (q) => q.eq("cafeAccountId", accountId))
    .collect();

  return placements.sort((a, b) => b.placedOn - a.placedOn);
}

async function getCycleVisits(
  ctx: QueryCtx,
  accountId: Id<"cafeAccount">,
  cycleStart: number,
) {
  return await ctx.db
    .query("cafeVisit")
    .withIndex("by_cafeAccountId_cycleStart", (q) =>
      q.eq("cafeAccountId", accountId).eq("cycleStart", cycleStart),
    )
    .collect();
}

async function getDayInvites(
  ctx: QueryCtx,
  accountId: Id<"cafeAccount">,
  cycleStart: number,
) {
  const dayStart = cafeDayStart(cycleStart);

  return await ctx.db
    .query("cafeInvite")
    .withIndex("by_cafeAccountId_cycleStart", (q) =>
      q
        .eq("cafeAccountId", accountId)
        .gte("cycleStart", dayStart)
        .lt("cycleStart", dayStart + CAFE_DAY_MS),
    )
    .collect();
}

async function getRecords(
  ctx: QueryCtx,
  accountId: Id<"cafeAccount">,
  from: number,
  to: number,
) {
  const [visits, invites] = await Promise.all([
    ctx.db
      .query("cafeVisit")
      .withIndex("by_cafeAccountId_cycleStart", (q) =>
        q
          .eq("cafeAccountId", accountId)
          .gte("cycleStart", from)
          .lt("cycleStart", to),
      )
      .collect(),
    ctx.db
      .query("cafeInvite")
      .withIndex("by_cafeAccountId_cycleStart", (q) =>
        q
          .eq("cafeAccountId", accountId)
          .gte("cycleStart", from)
          .lt("cycleStart", to),
      )
      .collect(),
  ]);

  return {
    visits,
    invites,
  };
}

async function getPeriodMonths(
  ctx: QueryCtx,
  accountId: Id<"cafeAccount">,
  from = 0,
  to = Number.MAX_SAFE_INTEGER,
): Promise<CafeMonth[]> {
  const stored = await ctx.db
    .query("cafeStatsMonth")
    .withIndex("by_cafeAccountId_month", (q) =>
      q.eq("cafeAccountId", accountId).gte("month", from).lt("month", to),
    )
    .collect();

  const whole = stored.filter(({ month }) => nextCafeMonthStart(month) <= to);

  const partial = [
    ...new Set(
      [
        from,
        to,
      ]
        .filter((time) => time > 0 && time < Number.MAX_SAFE_INTEGER)
        .map(cafeMonthStart),
    ),
  ].filter(
    (month) => month < to && (month < from || nextCafeMonthStart(month) > to),
  );

  if (partial.length === 0) {
    return whole;
  }

  const placements = await getAccountFurniture(ctx, accountId);

  const counted = await Promise.all(
    partial.map(async (month) => {
      const { visits, invites } = await getRecords(
        ctx,
        accountId,
        Math.max(from, month),
        Math.min(to, nextCafeMonthStart(month)),
      );

      return {
        month,
        cycles: cafeMonthTotalsOf(month, visits, invites.length).cycles,
        cafes: buildCafeMonth({
          visits,
          invites,
          placements,
        }),
      };
    }),
  );

  return [
    ...whole,
    ...counted,
  ].sort((a, b) => a.month - b.month);
}

async function getSummary(ctx: QueryCtx, accountId: Id<"cafeAccount">) {
  return await ctx.db
    .query("cafeStatsSummary")
    .withIndex("by_cafeAccountId", (q) => q.eq("cafeAccountId", accountId))
    .unique();
}

async function getTotals(ctx: QueryCtx, accountId: Id<"cafeAccount">) {
  const months = (await getSummary(ctx, accountId))?.months ?? [];

  return {
    trackedCycles: months.reduce((sum, month) => sum + month.cycles, 0),
    visitCount: months.reduce((sum, month) => sum + month.visits, 0),
    inviteCount: months.reduce((sum, month) => sum + month.invites, 0),
    lastCycleStart: months.reduce<number | null>(
      (last, month) =>
        month.lastCycle === null || (last !== null && last > month.lastCycle)
          ? last
          : month.lastCycle,
      null,
    ),
  };
}

async function findOwnAccount(
  ctx: AuthenticatedCtx,
  accountId: Id<"cafeAccount">,
) {
  const account = await ctx.db.get(accountId);

  if (!account) {
    return null;
  }

  if (account.userId !== ctx.user._id) {
    throw notFound(ACCOUNT_NOT_FOUND);
  }

  return account;
}

async function rebuildMonths(
  ctx: MutationCtx,
  cafeAccountId: Id<"cafeAccount">,
  times: number[],
) {
  const months = new Set(times.map(cafeMonthStart));

  for (const month of months) {
    await ctx.scheduler.runAfter(0, internal.cafeVisits.rebuildMonth, {
      cafeAccountId,
      month,
    });
  }
}

function placedInMonth({ placedOn, removedOn }: PlacedTime, month: number) {
  return (
    placedOn < nextCafeMonthStart(month) &&
    (removedOn === undefined || removedOn >= month)
  );
}

async function rebuildPlacedMonths(
  ctx: MutationCtx,
  cafeAccountId: Id<"cafeAccount">,
  placements: PlacedTime[],
) {
  const months = (await getSummary(ctx, cafeAccountId))?.months ?? [];

  await rebuildMonths(
    ctx,
    cafeAccountId,
    months
      .map(({ month }) => month)
      .filter((month) =>
        placements.some((placement) => placedInMonth(placement, month)),
      ),
  );
}

export const getOwnAccounts = authenticatedQuery({
  args: {},
  handler: async (ctx) => {
    const accounts = await getUserAccounts(ctx);

    const withCounts = await Promise.all(
      accounts.map(async (account) => {
        const { trackedCycles, visitCount, lastCycleStart } = await getTotals(
          ctx,
          account._id,
        );

        return {
          ...account,
          trackedCycles,
          visitCount,
          lastCycleStart,
        };
      }),
    );

    return withCounts.sort((a, b) => {
      if (Boolean(a.archived) !== Boolean(b.archived)) {
        return a.archived ? 1 : -1;
      }

      return getAccountSortOrder(a) - getAccountSortOrder(b);
    });
  },
});

export const getAccount = authenticatedQuery({
  args: {
    accountId: v.id("cafeAccount"),
  },
  handler: async (ctx, { accountId }) => {
    return await findOwnAccount(ctx, accountId);
  },
});

export const getAccountSummary = authenticatedQuery({
  args: {
    accountId: v.id("cafeAccount"),
  },
  handler: async (ctx, { accountId }) => {
    const account = await findOwnAccount(ctx, accountId);

    if (!account) {
      return null;
    }

    const [totals, furniture] = await Promise.all([
      getTotals(ctx, accountId),
      getAccountFurniture(ctx, accountId),
    ]);

    return {
      ...account,
      ...totals,
      placedFurniture: furniture.filter(
        (placement) => placement.removedOn === undefined,
      ).length,
    };
  },
});

export const getCycle = authenticatedQuery({
  args: {
    accountId: v.id("cafeAccount"),
    cycleStart: v.number(),
  },
  handler: async (ctx, { accountId, cycleStart }) => {
    const account = await findOwnAccount(ctx, accountId);

    if (!account) {
      return null;
    }

    const [visits, invites] = await Promise.all([
      getCycleVisits(ctx, accountId, cycleStart),
      getDayInvites(ctx, accountId, cycleStart),
    ]);

    return {
      visits,
      invites,
    };
  },
});

export const listVisits = authenticatedQuery({
  args: {
    accountId: v.id("cafeAccount"),
    paginationOpts: paginationOptsValidator,
    ...cafeRangeArgs,
  },
  handler: async (ctx, { accountId, paginationOpts, cafe, from, to }) => {
    await assertAccount(ctx, accountId);

    const visits = ctx.db
      .query("cafeVisit")
      .withIndex("by_cafeAccountId_cycleStart", (q) =>
        q
          .eq("cafeAccountId", accountId)
          .gte("cycleStart", from ?? 0)
          .lt("cycleStart", to ?? Number.MAX_SAFE_INTEGER),
      )
      .order("desc");

    return await (cafe
      ? visits.filter((q) => q.eq(q.field("cafe"), cafe))
      : visits
    ).paginate(paginationOpts);
  },
});

export const listInvites = authenticatedQuery({
  args: {
    accountId: v.id("cafeAccount"),
    paginationOpts: paginationOptsValidator,
    ...cafeRangeArgs,
  },
  handler: async (ctx, { accountId, paginationOpts, cafe, from, to }) => {
    await assertAccount(ctx, accountId);

    const invites = ctx.db
      .query("cafeInvite")
      .withIndex("by_cafeAccountId_cycleStart", (q) =>
        q
          .eq("cafeAccountId", accountId)
          .gte("cycleStart", from ?? 0)
          .lt("cycleStart", to ?? Number.MAX_SAFE_INTEGER),
      )
      .order("desc");

    return await (cafe
      ? invites.filter((q) => q.eq(q.field("cafe"), cafe))
      : invites
    ).paginate(paginationOpts);
  },
});

// Not paginated: accounts have a few dozen placements at most
export const getFurniture = authenticatedQuery({
  args: {
    accountId: v.id("cafeAccount"),
  },
  handler: async (ctx, { accountId }) => {
    const account = await findOwnAccount(ctx, accountId);

    return account ? await getAccountFurniture(ctx, accountId) : null;
  },
});

export const getStatistics = authenticatedQuery({
  args: {
    accountId: v.id("cafeAccount"),
    from: v.optional(v.number()),
    to: v.optional(v.number()),
  },
  handler: async (ctx, { accountId, from, to }) => {
    const account = await findOwnAccount(ctx, accountId);

    if (!account) {
      return null;
    }

    const months = await getPeriodMonths(ctx, accountId, from, to);

    return combineCafeMonths(months);
  },
});

export const getStudentMonths = authenticatedQuery({
  args: {
    accountId: v.id("cafeAccount"),
    studentIds: v.array(v.string()),
    from: v.optional(v.number()),
    to: v.optional(v.number()),
  },
  handler: async (ctx, { accountId, studentIds, from, to }) => {
    const account = await findOwnAccount(ctx, accountId);

    if (!account) {
      return null;
    }

    if (studentIds.length > MAX_COMPARED_STUDENTS) {
      throw invalid(
        `Ask for at most ${MAX_COMPARED_STUDENTS} students at a time.`,
      );
    }

    const months = await getPeriodMonths(ctx, accountId, from, to);

    return months.map((month) => pickStudentMonth(month, studentIds));
  },
});

export const createAccount = authenticatedMutation({
  args: cafeAccountArgs,
  handler: async (ctx, args) => {
    const identity = await resolveNewRecord(ctx, "cafeAccount", args);

    assertName(identity.name);

    const accounts = await getUserAccounts(ctx);

    return ctx.db.insert("cafeAccount", {
      ...identity,
      userId: ctx.user._id,
      name: identity.name.trim(),
      sortOrder: firstSortOrder(accounts),
    });
  },
});

export const updateAccount = authenticatedMutation({
  args: {
    accountId: v.id("cafeAccount"),
    gameAccountId: gameAccountChange,
    name: cafeAccountArgs.name,
    gameServer: cafeAccountArgs.gameServer,
    archived: v.optional(v.boolean()),
    pinnedStudentIds: v.optional(v.array(v.string())),
  },
  handler: async (ctx, { accountId, gameAccountId, ...changes }) => {
    const account = await moveToGameAccount(
      ctx,
      "cafeAccount",
      await assertAccount(ctx, accountId),
      gameAccountId,
    );

    const patch: Partial<Account> = changes;

    assertIdentityUnchanged(
      {
        table: "cafeAccount",
        doc: account,
      },
      changes,
    );

    if (changes.name !== undefined) {
      assertName(changes.name);
      patch.name = changes.name.trim();
    }

    if (changes.pinnedStudentIds) {
      assertPinnedStudents(changes.pinnedStudentIds);
    }

    if (account.archived && changes.archived === false) {
      patch.sortOrder = firstSortOrder(await getUserAccounts(ctx));
    }

    await ctx.db.patch(accountId, patch);
  },
});

export const reorderAccounts = authenticatedMutation({
  args: {
    accountIds: v.array(v.id("cafeAccount")),
  },
  handler: async (ctx, { accountIds }) => {
    const accounts = await getUserAccounts(ctx);
    const activeAccounts = accounts.filter((account) => !account.archived);
    const requestedAccounts = new Set(accountIds);

    if (
      requestedAccounts.size !== accountIds.length ||
      requestedAccounts.size !== activeAccounts.length ||
      !activeAccounts.every((account) => requestedAccounts.has(account._id))
    ) {
      throw invalid("Account order must include every active account once.");
    }

    for (const [sortOrder, accountId] of accountIds.entries()) {
      await ctx.db.patch(accountId, {
        sortOrder,
      });
    }
  },
});

export const deleteAccount = authenticatedMutation({
  args: {
    accountId: v.id("cafeAccount"),
  },
  handler: async (ctx, { accountId }) => {
    await assertAccount(ctx, accountId);
    await ctx.db.delete(accountId);

    // Years of visits are more than one mutation may delete
    await ctx.scheduler.runAfter(0, internal.cafeVisits.deleteAccountRecords, {
      cafeAccountId: accountId,
    });
  },
});

export const saveVisits = authenticatedMutation({
  args: {
    cafeAccountId: v.id("cafeAccount"),
    visits: v.array(v.object(cafeVisitArgs)),
  },
  handler: async (ctx, { cafeAccountId, visits }) => {
    await assertAccount(ctx, cafeAccountId);

    if (visits.length === 0 || visits.length > MAX_VISITS_PER_SAVE) {
      throw invalid(`Send 1 to ${MAX_VISITS_PER_SAVE} visits at a time.`);
    }

    const seen = new Set<string>();

    for (const visit of visits) {
      assertVisit(visit);

      const key = `${visit.cycleStart}:${visit.cafe}`;

      if (seen.has(key)) {
        throw invalid("Each cafe and cycle can only be sent once.");
      }

      seen.add(key);
    }

    const ids: Id<"cafeVisit">[] = [];

    for (const visit of visits) {
      const cycleVisits = await getCycleVisits(
        ctx,
        cafeAccountId,
        visit.cycleStart,
      );

      const sent = visits.filter(
        (entry) => entry.cycleStart === visit.cycleStart,
      );

      // The other cafes' visitors, as they'll be once everything sent is saved
      const others = [
        ...sent,
        ...cycleVisits.filter(
          (entry) => !sent.some(({ cafe }) => cafe === entry.cafe),
        ),
      ].filter((entry) => entry.cafe !== visit.cafe);

      if (
        others.some((entry) =>
          entry.studentIds.some((id) => visit.studentIds.includes(id)),
        )
      ) {
        throw invalid("A student can only visit one cafe per cycle.");
      }

      const existing = cycleVisits.find((entry) => entry.cafe === visit.cafe);

      if (existing) {
        await ctx.db.patch(existing._id, {
          studentIds: visit.studentIds,
        });

        ids.push(existing._id);

        continue;
      }

      ids.push(
        await ctx.db.insert("cafeVisit", {
          userId: ctx.user._id,
          cafeAccountId,
          ...visit,
        }),
      );
    }

    await rebuildMonths(
      ctx,
      cafeAccountId,
      visits.map((visit) => visit.cycleStart),
    );

    const saved = await Promise.all(ids.map((id) => ctx.db.get(id)));

    return saved.filter((visit) => visit !== null);
  },
});

export const deleteVisit = authenticatedMutation({
  args: {
    visitId: v.id("cafeVisit"),
    cafeAccountId: v.optional(v.id("cafeAccount")),
  },
  handler: async (ctx, { visitId, cafeAccountId }) => {
    const visit = await getOwnDoc(ctx, visitId, "Cafe visit not found.");

    if (cafeAccountId && visit.cafeAccountId !== cafeAccountId) {
      throw notFound("Cafe visit not found.");
    }

    await ctx.db.delete(visitId);

    await rebuildMonths(ctx, visit.cafeAccountId, [
      visit.cycleStart,
    ]);
  },
});

export const clearVisit = authenticatedMutation({
  args: {
    cafeAccountId: v.id("cafeAccount"),
    cafe: cafeVisitArgs.cafe,
    cycleStart: cafeVisitArgs.cycleStart,
  },
  handler: async (ctx, { cafeAccountId, cafe, cycleStart }) => {
    await assertAccount(ctx, cafeAccountId);

    const visit = (await getCycleVisits(ctx, cafeAccountId, cycleStart)).find(
      (entry) => entry.cafe === cafe,
    );

    if (!visit) {
      return;
    }

    await ctx.db.delete(visit._id);

    await rebuildMonths(ctx, cafeAccountId, [
      cycleStart,
    ]);
  },
});

export const saveInvite = authenticatedMutation({
  args: {
    cafeAccountId: v.id("cafeAccount"),
    ...cafeInviteArgs,
  },
  handler: async (ctx, { cafeAccountId, ...invite }) => {
    await assertAccount(ctx, cafeAccountId);
    assertCycle(invite.cycleStart, "cycleStart");

    if (invite.studentId.trim() === "") {
      throw invalid("Student id can't be empty.");
    }

    const existing = (
      await getDayInvites(ctx, cafeAccountId, invite.cycleStart)
    ).find((entry) => entry.cafe === invite.cafe && entry.kind === invite.kind);

    let inviteId = existing?._id;

    if (inviteId) {
      await ctx.db.patch(inviteId, {
        cycleStart: invite.cycleStart,
        studentId: invite.studentId,
      });
    } else {
      inviteId = await ctx.db.insert("cafeInvite", {
        userId: ctx.user._id,
        cafeAccountId,
        ...invite,
      });
    }

    await rebuildMonths(ctx, cafeAccountId, [
      invite.cycleStart,
    ]);

    return await ctx.db.get(inviteId);
  },
});

export const deleteInvite = authenticatedMutation({
  args: {
    inviteId: v.id("cafeInvite"),
    cafeAccountId: v.optional(v.id("cafeAccount")),
  },
  handler: async (ctx, { inviteId, cafeAccountId }) => {
    const invite = await getOwnDoc(ctx, inviteId, "Cafe invite not found.");

    if (cafeAccountId && invite.cafeAccountId !== cafeAccountId) {
      throw notFound("Cafe invite not found.");
    }

    await ctx.db.delete(inviteId);

    await rebuildMonths(ctx, invite.cafeAccountId, [
      invite.cycleStart,
    ]);
  },
});

export const clearInvite = authenticatedMutation({
  args: {
    cafeAccountId: v.id("cafeAccount"),
    cafe: cafeInviteArgs.cafe,
    kind: cafeInviteArgs.kind,
    cycleStart: cafeInviteArgs.cycleStart,
  },
  handler: async (ctx, { cafeAccountId, cafe, kind, cycleStart }) => {
    await assertAccount(ctx, cafeAccountId);

    const invite = (await getDayInvites(ctx, cafeAccountId, cycleStart)).find(
      (entry) =>
        entry.cafe === cafe &&
        entry.kind === kind &&
        entry.cycleStart === cycleStart,
    );

    if (!invite) {
      return;
    }

    await ctx.db.delete(invite._id);

    await rebuildMonths(ctx, cafeAccountId, [
      cycleStart,
    ]);
  },
});

export const createFurniture = authenticatedMutation({
  args: {
    cafeAccountId: v.id("cafeAccount"),
    ...cafeFurnitureArgs,
    studentIds: furnitureStudentIds,
  },
  handler: async (ctx, { cafeAccountId, ...placement }) => {
    await assertAccount(ctx, cafeAccountId);
    assertFurniture(placement);

    const placementId = await ctx.db.insert("cafeFurniture", {
      userId: ctx.user._id,
      cafeAccountId,
      ...placement,
    });

    await rebuildPlacedMonths(ctx, cafeAccountId, [
      placement,
    ]);

    return await ctx.db.get(placementId);
  },
});

export const updateFurniture = authenticatedMutation({
  args: {
    placementId: v.id("cafeFurniture"),
    cafeAccountId: v.optional(v.id("cafeAccount")),
    ...cafeFurnitureArgs,
    studentIds: furnitureStudentIds,
  },
  handler: async (ctx, { placementId, cafeAccountId, ...placement }) => {
    const current = await getOwnDoc(ctx, placementId, PLACEMENT_NOT_FOUND);

    if (cafeAccountId && current.cafeAccountId !== cafeAccountId) {
      throw notFound(PLACEMENT_NOT_FOUND);
    }

    assertFurniture(placement);

    await ctx.db.replace(placementId, {
      userId: current.userId,
      cafeAccountId: current.cafeAccountId,
      ...placement,
    });

    await rebuildPlacedMonths(ctx, current.cafeAccountId, [
      current,
      placement,
    ]);

    return await ctx.db.get(placementId);
  },
});

export const deleteFurniture = authenticatedMutation({
  args: {
    placementId: v.id("cafeFurniture"),
    cafeAccountId: v.optional(v.id("cafeAccount")),
  },
  handler: async (ctx, { placementId, cafeAccountId }) => {
    const placement = await getOwnDoc(ctx, placementId, PLACEMENT_NOT_FOUND);

    if (cafeAccountId && placement.cafeAccountId !== cafeAccountId) {
      throw notFound(PLACEMENT_NOT_FOUND);
    }

    await ctx.db.delete(placementId);

    await rebuildPlacedMonths(ctx, placement.cafeAccountId, [
      placement,
    ]);
  },
});

export const rebuildMonth = internalMutation({
  args: {
    cafeAccountId: v.id("cafeAccount"),
    month: v.number(),
  },
  handler: async (ctx, { cafeAccountId, month }) => {
    const account = await ctx.db.get(cafeAccountId);

    if (!account) {
      return;
    }

    const [{ visits, invites }, placements, existing, summary] =
      await Promise.all([
        getRecords(ctx, cafeAccountId, month, nextCafeMonthStart(month)),
        getAccountFurniture(ctx, cafeAccountId),
        ctx.db
          .query("cafeStatsMonth")
          .withIndex("by_cafeAccountId_month", (q) =>
            q.eq("cafeAccountId", cafeAccountId).eq("month", month),
          )
          .unique(),
        getSummary(ctx, cafeAccountId),
      ]);

    const empty = visits.length === 0 && invites.length === 0;
    const totals = cafeMonthTotalsOf(month, visits, invites.length);

    if (empty && existing) {
      await ctx.db.delete(existing._id);
    }

    if (!empty) {
      const stats = {
        userId: account.userId,
        cafeAccountId,
        month,
        cycles: totals.cycles,
        cafes: buildCafeMonth({
          visits,
          invites,
          placements,
        }),
      };

      if (existing) {
        await ctx.db.replace(existing._id, stats);
      } else {
        await ctx.db.insert("cafeStatsMonth", stats);
      }
    }

    const months = [
      ...(summary?.months ?? []).filter((entry) => entry.month !== month),
      ...(empty
        ? []
        : [
            totals,
          ]),
    ].sort((a, b) => a.month - b.month);

    if (summary) {
      await ctx.db.patch(summary._id, {
        months,
      });
    } else {
      await ctx.db.insert("cafeStatsSummary", {
        userId: account.userId,
        cafeAccountId,
        months,
      });
    }
  },
});

export const deleteAccountRecords = internalMutation({
  args: {
    cafeAccountId: v.id("cafeAccount"),
  },
  handler: async (ctx, { cafeAccountId }) => {
    const batches = await Promise.all([
      ctx.db
        .query("cafeVisit")
        .withIndex("by_cafeAccountId_cycleStart", (q) =>
          q.eq("cafeAccountId", cafeAccountId),
        )
        .take(DELETE_BATCH_SIZE),
      ctx.db
        .query("cafeInvite")
        .withIndex("by_cafeAccountId_cycleStart", (q) =>
          q.eq("cafeAccountId", cafeAccountId),
        )
        .take(DELETE_BATCH_SIZE),
      ctx.db
        .query("cafeFurniture")
        .withIndex("by_cafeAccountId", (q) =>
          q.eq("cafeAccountId", cafeAccountId),
        )
        .take(DELETE_BATCH_SIZE),
      ctx.db
        .query("cafeStatsMonth")
        .withIndex("by_cafeAccountId_month", (q) =>
          q.eq("cafeAccountId", cafeAccountId),
        )
        .take(DELETE_BATCH_SIZE),
      ctx.db
        .query("cafeStatsSummary")
        .withIndex("by_cafeAccountId", (q) =>
          q.eq("cafeAccountId", cafeAccountId),
        )
        .take(DELETE_BATCH_SIZE),
    ]);

    for (const batch of batches) {
      for (const doc of batch) {
        await ctx.db.delete(doc._id);
      }
    }

    if (batches.some((batch) => batch.length === DELETE_BATCH_SIZE)) {
      await ctx.scheduler.runAfter(
        0,
        internal.cafeVisits.deleteAccountRecords,
        {
          cafeAccountId,
        },
      );
    }
  },
});
