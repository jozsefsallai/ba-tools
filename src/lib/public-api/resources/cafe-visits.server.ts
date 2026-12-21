import "server-only";

import type { PaginationOptions } from "convex/server";
import { z } from "zod";
import { CAFES } from "@/lib/cafe-visits/cafes";
import {
  cafeCycleStart,
  cafeMonthStart,
  currentCafeCycleStart,
  nextCafeMonthStart,
} from "@/lib/cafe-visits/cycles";
import { finalizeCafeStatistics } from "@/lib/cafe-visits/statistics";
import { getInteractiveFurniture } from "@/lib/data/furniture.server";
import { getCachedStudents } from "@/lib/data/students.server";
import {
  type UserArgs,
  userMutation,
  userQuery,
} from "@/lib/public-api/convex.server";
import { ApiError } from "@/lib/public-api/response";
import { mergeForUpdate, notFound } from "@/lib/public-api/route";
import { toPage, toResource } from "@/lib/public-api/serialize";
import { getStudentModeAliases } from "@/lib/student-utils";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

const FURNITURE_UPDATE_KEYS = [
  "cafe",
  "furnitureId",
  "count",
  "placedOn",
  "removedOn",
] as const;

// The end of the year 9999: month arithmetic fails at the end of `Date`'s range
export const MAX_CAFE_QUERY_TIME = Date.UTC(10_000, 0) - 1;

export const cafeVisitQuerySchema = z.object({
  cafe: z.coerce.number().pipe(z.literal(CAFES)).optional(),
  from: z.coerce.number().int().min(0).max(MAX_CAFE_QUERY_TIME).optional(),
  to: z.coerce.number().int().min(0).max(MAX_CAFE_QUERY_TIME).optional(),
});

export const cafeStatisticsQuerySchema = cafeVisitQuerySchema;

type CafeVisitQuery = z.infer<typeof cafeVisitQuerySchema>;

type CafeStatisticsQuery = z.infer<typeof cafeStatisticsQuerySchema>;

async function findFurniture(userId: string, accountId: string) {
  const furniture = await userQuery(userId, api.cafeVisits.getFurniture, {
    accountId: accountId as Id<"cafeAccount">,
  });

  if (!furniture) {
    throw notFound("Cafe account not found.");
  }

  return furniture;
}

function findPlacement(
  furniture: Awaited<ReturnType<typeof findFurniture>>,
  placementId: string,
) {
  const placement = furniture.find((entry) => entry._id === placementId);

  if (!placement) {
    throw notFound("Furniture placement not found.");
  }

  return placement;
}

async function getCafeStudentAliases() {
  return getStudentModeAliases(await getCachedStudents());
}

function mergeModes(aliases: Map<string, string>, studentId: unknown) {
  return typeof studentId === "string"
    ? (aliases.get(studentId) ?? studentId)
    : studentId;
}

function mergeModeList(aliases: Map<string, string>, studentIds: unknown) {
  return Array.isArray(studentIds)
    ? [
        ...new Set(studentIds.map((id: unknown) => mergeModes(aliases, id))),
      ]
    : studentIds;
}

async function furnitureStudents(furnitureId: unknown) {
  const [furniture, aliases] = await Promise.all([
    getInteractiveFurniture(),
    getCafeStudentAliases(),
  ]);

  const piece = furniture.find((entry) => entry.id === furnitureId);

  if (!piece) {
    throw new ApiError(
      "INVALID_REQUEST",
      "`furnitureId` must be an interactive furniture id from the furniture list.",
    );
  }

  return [
    ...new Set(piece.studentIds.map((id) => aliases.get(id) ?? id)),
  ];
}

function snapTime(value: unknown, snap: (ms: number) => number) {
  return typeof value === "number" && Number.isFinite(value)
    ? snap(value)
    : value;
}

function snapPlacement(input: Record<string, unknown>) {
  return {
    ...input,
    placedOn: snapTime(input.placedOn, cafeCycleStart),
    removedOn:
      input.removedOn === null
        ? undefined
        : snapTime(input.removedOn, cafeCycleStart),
  };
}

export async function listCafeAccounts(userId: string) {
  return toResource(await userQuery(userId, api.cafeVisits.getOwnAccounts, {}));
}

export async function getCafeAccount(userId: string, accountId: string) {
  const summary = await userQuery(userId, api.cafeVisits.getAccountSummary, {
    accountId: accountId as Id<"cafeAccount">,
  });

  if (!summary) {
    throw notFound("Cafe account not found.");
  }

  return toResource({
    ...summary,
    currentCycleStart: currentCafeCycleStart(),
  });
}

export async function createCafeAccount(
  userId: string,
  input: Record<string, unknown>,
) {
  const accountId = await userMutation(
    userId,
    api.cafeVisits.createAccount,
    input as UserArgs<typeof api.cafeVisits.createAccount>,
  );

  return await getCafeAccount(userId, accountId);
}

export async function updateCafeAccount(
  userId: string,
  accountId: string,
  patch: Record<string, unknown>,
) {
  const changes = {
    ...patch,
  };

  if (patch.pinnedStudentIds !== undefined) {
    changes.pinnedStudentIds = mergeModeList(
      await getCafeStudentAliases(),
      patch.pinnedStudentIds,
    );
  }

  await userMutation(userId, api.cafeVisits.updateAccount, {
    ...changes,
    accountId: accountId as Id<"cafeAccount">,
  } as UserArgs<typeof api.cafeVisits.updateAccount>);

  return await getCafeAccount(userId, accountId);
}

export async function deleteCafeAccount(userId: string, accountId: string) {
  await userMutation(userId, api.cafeVisits.deleteAccount, {
    accountId: accountId as Id<"cafeAccount">,
  });
}

export async function listCafeVisits(
  userId: string,
  accountId: string,
  query: CafeVisitQuery,
  paginationOpts: PaginationOptions,
) {
  return toPage(
    await userQuery(userId, api.cafeVisits.listVisits, {
      accountId: accountId as Id<"cafeAccount">,
      paginationOpts,
      ...query,
    }),
  );
}

export async function saveCafeVisits(
  userId: string,
  accountId: string,
  { visits }: Record<string, unknown>,
) {
  if (!Array.isArray(visits)) {
    throw new ApiError("INVALID_REQUEST", "`visits` must be an array.");
  }

  const aliases = await getCafeStudentAliases();

  return toResource(
    await userMutation(userId, api.cafeVisits.saveVisits, {
      cafeAccountId: accountId as Id<"cafeAccount">,
      visits: visits.map((visit) => ({
        ...visit,
        cycleStart: snapTime(visit?.cycleStart, cafeCycleStart),
        studentIds: mergeModeList(aliases, visit?.studentIds),
      })),
    } as UserArgs<typeof api.cafeVisits.saveVisits>),
  );
}

export async function deleteCafeVisit(
  userId: string,
  accountId: string,
  visitId: string,
) {
  await userMutation(userId, api.cafeVisits.deleteVisit, {
    visitId: visitId as Id<"cafeVisit">,
    cafeAccountId: accountId as Id<"cafeAccount">,
  });
}

export async function listCafeInvites(
  userId: string,
  accountId: string,
  query: CafeVisitQuery,
  paginationOpts: PaginationOptions,
) {
  return toPage(
    await userQuery(userId, api.cafeVisits.listInvites, {
      accountId: accountId as Id<"cafeAccount">,
      paginationOpts,
      ...query,
    }),
  );
}

export async function saveCafeInvite(
  userId: string,
  accountId: string,
  input: Record<string, unknown>,
) {
  const aliases = await getCafeStudentAliases();

  return toResource(
    await userMutation(userId, api.cafeVisits.saveInvite, {
      ...input,
      studentId: mergeModes(aliases, input.studentId),
      cycleStart: snapTime(input.cycleStart, cafeCycleStart),
      cafeAccountId: accountId as Id<"cafeAccount">,
    } as UserArgs<typeof api.cafeVisits.saveInvite>),
  );
}

export async function deleteCafeInvite(
  userId: string,
  accountId: string,
  inviteId: string,
) {
  await userMutation(userId, api.cafeVisits.deleteInvite, {
    inviteId: inviteId as Id<"cafeInvite">,
    cafeAccountId: accountId as Id<"cafeAccount">,
  });
}

export async function listCafeFurniture(userId: string, accountId: string) {
  return toResource(await findFurniture(userId, accountId));
}

export async function createCafeFurniture(
  userId: string,
  accountId: string,
  input: Record<string, unknown>,
) {
  const studentIds = await furnitureStudents(input.furnitureId);

  return toResource(
    await userMutation(userId, api.cafeVisits.createFurniture, {
      ...snapPlacement(input),
      studentIds,
      cafeAccountId: accountId as Id<"cafeAccount">,
    } as UserArgs<typeof api.cafeVisits.createFurniture>),
  );
}

export async function updateCafeFurniture(
  userId: string,
  accountId: string,
  placementId: string,
  patch: Record<string, unknown>,
) {
  const current = findPlacement(
    await findFurniture(userId, accountId),
    placementId,
  );

  const fields = mergeForUpdate(current, FURNITURE_UPDATE_KEYS, patch);
  const merged = snapPlacement(fields);

  return toResource(
    await userMutation(userId, api.cafeVisits.updateFurniture, {
      ...merged,
      studentIds: await furnitureStudents(fields.furnitureId),
      placementId: current._id,
      cafeAccountId: current.cafeAccountId,
    } as UserArgs<typeof api.cafeVisits.updateFurniture>),
  );
}

export async function deleteCafeFurniture(
  userId: string,
  accountId: string,
  placementId: string,
) {
  await userMutation(userId, api.cafeVisits.deleteFurniture, {
    placementId: placementId as Id<"cafeFurniture">,
    cafeAccountId: accountId as Id<"cafeAccount">,
  });
}

export async function getCafeStatistics(
  userId: string,
  accountId: string,
  { cafe, from, to }: CafeStatisticsQuery = {},
) {
  const fromMonth = from === undefined ? undefined : cafeMonthStart(from);

  const toMonth =
    to === undefined ? undefined : nextCafeMonthStart(cafeMonthStart(to - 1));

  const [period, studentAliases] = await Promise.all([
    userQuery(userId, api.cafeVisits.getStatistics, {
      accountId: accountId as Id<"cafeAccount">,
      from: fromMonth,
      to: toMonth,
    }),
    getCafeStudentAliases(),
  ]);

  if (!period) {
    throw notFound("Cafe account not found.");
  }

  return {
    from: fromMonth ?? null,
    to: toMonth ?? null,
    ...finalizeCafeStatistics(period, {
      cafe,
      studentAliases,
    }),
  };
}

export async function listInteractiveFurniture() {
  return await getInteractiveFurniture();
}
