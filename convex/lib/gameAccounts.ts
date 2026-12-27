import type { Infer } from "convex/values";
import { isValidFriendCode } from "@/lib/friend-code";
import {
  isServerSupported,
  isSingleRecord,
  RECORD_TABLES,
  type RecordTable,
} from "@/lib/game-accounts/records";
import {
  type GameServer,
  isPvpSeasonAvailable,
  LATEST_PVP_SEASON_BY_SERVER,
} from "@/lib/types";
import type { Doc, Id } from "~convex/dataModel";
import type { MutationCtx, QueryCtx } from "~convex/server";
import { conflict, invalid } from "./errors";
import { type AuthenticatedCtx, getOwnDoc } from "./ownership";
import type { gameAccountRecord } from "./validators";

const TABLE_NAMES: Record<RecordTable, string> = {
  roster: "roster",
  recruitmentAccount: "recruitment tracker",
  cafeAccount: "cafe tracker",
  pvpSeason: "PVP log",
  giftInventory: "gift inventory",
};

export type AuthenticatedMutationCtx = AuthenticatedCtx & MutationCtx;

export type GameAccount = Doc<"gameAccount">;

export type GameAccountRecord = {
  [Table in RecordTable]: {
    table: Table;
    doc: Doc<Table>;
  };
}[RecordTable];

type Identity = {
  name?: string;
  gameServer?: GameServer;
  friendCode?: string;
  studentRepId?: string | null;
};

type GameAccountChanges = Partial<Pick<GameAccount, "name" | "gameServer">> & {
  friendCode?: string | null;
  studentRepId?: string | null;
};

// Creation times are higher than any position, so new accounts come last.
function getSortOrder({ sortOrder, _creationTime }: GameAccount) {
  return sortOrder ?? _creationTime;
}

export async function getOwnGameAccounts(ctx: AuthenticatedCtx) {
  const accounts = await ctx.db
    .query("gameAccount")
    .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
    .collect();

  return accounts.sort((a, b) => getSortOrder(a) - getSortOrder(b));
}

export async function getOwnGameAccount(
  ctx: AuthenticatedCtx,
  id: Id<"gameAccount">,
) {
  return await getOwnDoc(ctx, id, "Game account not found.");
}

async function collectRecords(
  collect: (table: RecordTable) => Promise<Doc<RecordTable>[]>,
) {
  const records = await Promise.all(
    RECORD_TABLES.map(async (table) =>
      (await collect(table)).map(
        (doc) =>
          ({
            table,
            doc,
          }) as GameAccountRecord,
      ),
    ),
  );

  return records.flat();
}

export async function getOwnRecords(ctx: AuthenticatedCtx) {
  return await collectRecords((table) =>
    ctx.db
      .query(table)
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .collect(),
  );
}

export async function getAccountRecords(
  ctx: AuthenticatedCtx,
  gameAccountId: Id<"gameAccount">,
) {
  return await collectRecords((table) =>
    ctx.db
      .query(table)
      .withIndex("by_userId_gameAccountId", (q) =>
        q.eq("userId", ctx.user._id).eq("gameAccountId", gameAccountId),
      )
      .collect(),
  );
}

export async function hasLegacyRecords(ctx: AuthenticatedCtx) {
  const found = await Promise.all(
    RECORD_TABLES.map((table) =>
      ctx.db
        .query(table)
        .withIndex("by_userId_gameAccountId", (q) =>
          q.eq("userId", ctx.user._id).eq("gameAccountId", undefined),
        )
        .first(),
    ),
  );

  return found.some((doc) => doc !== null);
}

export async function getOwnRecord(
  ctx: AuthenticatedCtx,
  { table, id }: Infer<typeof gameAccountRecord>,
) {
  return {
    table,
    doc: await getOwnDoc(ctx, id, `This ${TABLE_NAMES[table]} doesn't exist.`),
  } as GameAccountRecord;
}

async function assertFriendCode(
  ctx: AuthenticatedCtx,
  gameServer: GameServer,
  friendCode: string,
) {
  if (!isValidFriendCode(friendCode)) {
    throw invalid("Friend code must be exactly 8 uppercase letters (A–Z).");
  }

  const roster = await findRosterByFriendCode(ctx, gameServer, friendCode);

  const accounts = await ctx.db
    .query("gameAccount")
    .withIndex("by_gameServer_friendCode", (q) =>
      q.eq("gameServer", gameServer).eq("friendCode", friendCode),
    )
    .collect();

  const holders = roster
    ? [
        roster,
        ...accounts,
      ]
    : accounts;

  if (holders.some(({ userId }) => userId !== ctx.user._id)) {
    throw conflict(
      "Someone else already uses this friend code on this server.",
    );
  }
}

export async function findRosterByFriendCode(
  ctx: QueryCtx,
  gameServer: GameServer,
  friendCode: string,
) {
  return await ctx.db
    .query("roster")
    .withIndex("by_gameServerAndFriendCode", (q) =>
      q.eq("gameServer", gameServer).eq("friendCode", friendCode),
    )
    .unique();
}

// Public roster pages are found by server and friend code, so no two rosters
// can share them, not even of the same user.
export async function assertRosterAddress(
  ctx: AuthenticatedCtx,
  gameServer: GameServer,
  friendCode: string,
  rosterId?: Id<"roster">,
) {
  await assertFriendCode(ctx, gameServer, friendCode);

  const existing = await findRosterByFriendCode(ctx, gameServer, friendCode);

  if (existing && existing._id !== rosterId) {
    throw conflict(
      "A roster with this game server and friend code already exists.",
    );
  }
}

function assertName(name: string) {
  if (name.trim() === "") {
    throw invalid("Account name can't be empty.");
  }
}

async function findAccountByFriendCode(
  ctx: AuthenticatedCtx,
  gameServer: GameServer,
  friendCode: string,
) {
  const accounts = await getOwnGameAccounts(ctx);

  return accounts.find(
    (account) =>
      account.gameServer === gameServer && account.friendCode === friendCode,
  );
}

async function assertNewFriendCode(
  ctx: AuthenticatedCtx,
  gameServer: GameServer,
  friendCode: string,
  accountId?: Id<"gameAccount">,
) {
  await assertFriendCode(ctx, gameServer, friendCode);

  const existing = await findAccountByFriendCode(ctx, gameServer, friendCode);

  if (existing && existing._id !== accountId) {
    throw conflict(
      "You already have a game account with this server and friend code.",
    );
  }
}

export function describeRecord({ table, doc }: GameAccountRecord) {
  return doc.name?.trim() ? `"${doc.name}"` : `This ${TABLE_NAMES[table]}`;
}

function assertServer(record: GameAccountRecord, gameServer: GameServer) {
  if (!isServerSupported(record.table, gameServer)) {
    throw invalid(
      `The China server isn't supported by the ${TABLE_NAMES[record.table]}.`,
    );
  }

  if (
    record.table === "pvpSeason" &&
    record.doc.seasonNumber !== undefined &&
    !isPvpSeasonAvailable(gameServer, record.doc.seasonNumber)
  ) {
    throw invalid(
      `${describeRecord(record)} is of season ${record.doc.seasonNumber}, but the latest on this server is season ${LATEST_PVP_SEASON_BY_SERVER[gameServer]}.`,
    );
  }
}

async function assertRoomFor(
  ctx: AuthenticatedCtx,
  account: GameAccount,
  table: RecordTable,
) {
  if (!isSingleRecord(table)) {
    return;
  }

  const existing = await ctx.db
    .query(table)
    .withIndex("by_userId_gameAccountId", (q) =>
      q.eq("userId", ctx.user._id).eq("gameAccountId", account._id),
    )
    .first();

  if (existing) {
    throw conflict(
      `"${account.name}" already has a ${TABLE_NAMES[table]}. A game account can only have one.`,
    );
  }
}

export async function createGameAccount(
  ctx: AuthenticatedMutationCtx,
  {
    name,
    gameServer,
    friendCode,
    studentRepId,
  }: Pick<GameAccount, "name" | "gameServer" | "friendCode" | "studentRepId">,
) {
  assertName(name);

  if (friendCode !== undefined) {
    await assertNewFriendCode(ctx, gameServer, friendCode);
  }

  const id = await ctx.db.insert("gameAccount", {
    userId: ctx.user._id,
    name: name.trim(),
    gameServer,
    friendCode,
    studentRepId,
  });

  return await getOwnGameAccount(ctx, id);
}

/**
 * Copies the account's identity to a record. Lists, public roster pages and
 * the API read a single document this way. Nothing else changes these fields
 * on a linked record (`assertIdentityUnchanged`).
 */
async function writeRecord(
  ctx: AuthenticatedMutationCtx,
  { table, doc }: GameAccountRecord,
  account: GameAccount,
) {
  const gameAccountId = account._id;
  const { name, gameServer, friendCode, studentRepId } = account;

  switch (table) {
    case "roster":
      if (friendCode === undefined) {
        throw invalid("A game account with a roster needs a friend code.");
      }

      await assertRosterAddress(ctx, gameServer, friendCode, doc._id);

      await ctx.db.patch(doc._id, {
        gameAccountId,
        name,
        gameServer,
        friendCode,
        studentRepId,
        lastUpdated: Date.now(),
      });

      return;

    case "recruitmentAccount":
      await ctx.db.patch(doc._id, {
        gameAccountId,
        name,
        gameServer,
      });

      return;

    case "cafeAccount":
      await ctx.db.patch(doc._id, {
        gameAccountId,
        name,
        gameServer,
      });

      return;

    case "giftInventory":
      await ctx.db.patch(doc._id, {
        gameAccountId,
        name,
      });

      return;

    case "pvpSeason":
      await ctx.db.patch(doc._id, {
        gameAccountId,
        gameServer,
      });
  }
}

export async function updateGameAccount(
  ctx: AuthenticatedMutationCtx,
  account: GameAccount,
  { name, gameServer, friendCode, studentRepId }: GameAccountChanges,
) {
  const next: GameAccount = {
    ...account,
    name: name?.trim() ?? account.name,
    gameServer: gameServer ?? account.gameServer,
    friendCode:
      friendCode === undefined ? account.friendCode : (friendCode ?? undefined),
    studentRepId:
      studentRepId === undefined
        ? account.studentRepId
        : (studentRepId ?? undefined),
  };

  assertName(next.name);

  if (
    next.friendCode !== undefined &&
    (next.friendCode !== account.friendCode ||
      next.gameServer !== account.gameServer)
  ) {
    await assertNewFriendCode(
      ctx,
      next.gameServer,
      next.friendCode,
      account._id,
    );
  }

  const records = await getAccountRecords(ctx, account._id);

  for (const record of records) {
    assertServer(record, next.gameServer);
  }

  await ctx.db.patch(account._id, {
    name: next.name,
    gameServer: next.gameServer,
    friendCode: next.friendCode,
    studentRepId: next.studentRepId,
  });

  for (const record of records) {
    await writeRecord(ctx, record, next);
  }

  return next;
}

/**
 * A roster takes its friend code along to an account without one. Whichever
 * account had it before can't have another roster that needs it, since no two
 * rosters share a friend code.
 */
export async function releaseFriendCode(
  ctx: AuthenticatedMutationCtx,
  { table, doc }: GameAccountRecord,
  gameServer: GameServer,
) {
  if (table !== "roster") {
    return;
  }

  const accounts = await getOwnGameAccounts(ctx);

  const holders = accounts.filter(
    (account) =>
      account.friendCode === doc.friendCode &&
      (account.gameServer === doc.gameServer ||
        account.gameServer === gameServer),
  );

  for (const holder of holders) {
    await ctx.db.patch(holder._id, {
      friendCode: undefined,
    });
  }
}

export async function linkRecord(
  ctx: AuthenticatedMutationCtx,
  record: GameAccountRecord,
  account: GameAccount,
) {
  const { table, doc } = record;

  if (doc.gameAccountId === account._id) {
    return account;
  }

  assertServer(record, account.gameServer);
  await assertRoomFor(ctx, account, table);

  if (table !== "roster") {
    await writeRecord(ctx, record, account);

    return account;
  }

  // Old rosters can have a friend code that isn't valid. The account's
  // replaces it.
  const friendCode = isValidFriendCode(doc.friendCode)
    ? doc.friendCode
    : account.friendCode;

  if (account.friendCode !== undefined && account.friendCode !== friendCode) {
    throw conflict(
      `This roster has another friend code than "${account.name}".`,
    );
  }

  if (account.friendCode === undefined) {
    await releaseFriendCode(ctx, record, account.gameServer);
  }

  const filled = await updateGameAccount(ctx, account, {
    friendCode,
    studentRepId: account.studentRepId ?? doc.studentRepId,
  });

  await writeRecord(ctx, record, filled);

  return filled;
}

export async function unlinkRecord(
  ctx: AuthenticatedMutationCtx,
  { doc }: GameAccountRecord,
) {
  await ctx.db.patch(doc._id, {
    gameAccountId: undefined,
  });
}

export async function moveToGameAccount<Table extends RecordTable>(
  ctx: AuthenticatedMutationCtx,
  table: Table,
  doc: Doc<Table>,
  gameAccountId: Id<"gameAccount"> | null | undefined,
): Promise<Doc<Table>> {
  if (gameAccountId === undefined) {
    return doc;
  }

  const record = {
    table,
    doc,
  } as unknown as GameAccountRecord;

  if (gameAccountId === null) {
    await unlinkRecord(ctx, record);
  } else {
    await linkRecord(ctx, record, await getOwnGameAccount(ctx, gameAccountId));
  }

  return (await ctx.db.get(doc._id as Id<Table>)) ?? doc;
}

export async function identityForNewRecord(
  ctx: AuthenticatedCtx,
  table: RecordTable,
  gameAccountId: Id<"gameAccount">,
) {
  const account = await getOwnGameAccount(ctx, gameAccountId);

  if (!isServerSupported(table, account.gameServer)) {
    throw invalid(
      `The China server isn't supported by the ${TABLE_NAMES[table]}.`,
    );
  }

  await assertRoomFor(ctx, account, table);

  return account;
}

export async function resolveNewRecord(
  ctx: AuthenticatedCtx,
  table: "recruitmentAccount" | "cafeAccount",
  {
    gameAccountId,
    name,
    gameServer,
  }: {
    gameAccountId?: Id<"gameAccount">;
    name?: string;
    gameServer?: GameServer;
  },
) {
  if (gameAccountId) {
    const account = await identityForNewRecord(ctx, table, gameAccountId);

    return {
      gameAccountId,
      name: account.name,
      gameServer: account.gameServer,
    };
  }

  if (name === undefined || gameServer === undefined) {
    throw invalid("Send `gameAccountId`, or both `name` and `gameServer`.");
  }

  return {
    name,
    gameServer,
  };
}

export function assertIdentityUnchanged(
  { table, doc }: GameAccountRecord,
  changes: Identity,
) {
  if (!doc.gameAccountId) {
    return;
  }

  const current: Identity = doc;

  for (const field of [
    "name",
    "gameServer",
    "friendCode",
    "studentRepId",
  ] as const) {
    // A PVP log has its own name
    if (table === "pvpSeason" && field === "name") {
      continue;
    }

    if (
      changes[field] !== undefined &&
      (changes[field] ?? undefined) !== current[field]
    ) {
      throw conflict(
        `This ${TABLE_NAMES[table]} belongs to a game account. Change its \`${field}\` there.`,
      );
    }
  }
}
