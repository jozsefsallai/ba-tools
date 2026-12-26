import "server-only";

import type { FunctionReturnType } from "convex/server";
import type { RecordTable } from "@/lib/game-accounts/records";
import {
  type UserArgs,
  userMutation,
  userQuery,
} from "@/lib/public-api/convex.server";
import { toResource } from "@/lib/public-api/serialize";
import { invalidatePublicRosters } from "@/lib/roster-cache.server";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

type GameAccount = FunctionReturnType<typeof api.gameAccounts.getById>;

async function findGameAccount(userId: string, id: string) {
  return await userQuery(userId, api.gameAccounts.getById, {
    id: id as Id<"gameAccount">,
  });
}

// `table` is a Convex table name, which the API doesn't expose.
function toGameAccount({ records, ...account }: GameAccount) {
  function idsOf(table: RecordTable) {
    return records
      .filter((record) => record.table === table)
      .map(({ id }) => id);
  }

  return toResource({
    ...account,
    rosterId: idsOf("roster")[0] ?? null,
    recruitmentAccountId: idsOf("recruitmentAccount")[0] ?? null,
    cafeAccountId: idsOf("cafeAccount")[0] ?? null,
    giftInventoryId: idsOf("giftInventory")[0] ?? null,
    pvpSeasonIds: idsOf("pvpSeason"),
  });
}

function invalidateRosters(records: GameAccount["records"]) {
  for (const record of records) {
    if (record.table === "roster") {
      invalidatePublicRosters(record);
    }
  }
}

export async function listGameAccounts(userId: string) {
  return toResource(await userQuery(userId, api.gameAccounts.getOwn, {}));
}

export async function getGameAccount(userId: string, id: string) {
  return toGameAccount(await findGameAccount(userId, id));
}

export async function createGameAccount(
  userId: string,
  input: Record<string, unknown>,
) {
  const id = await userMutation(
    userId,
    api.gameAccounts.create,
    input as UserArgs<typeof api.gameAccounts.create>,
  );

  return await getGameAccount(userId, id);
}

export async function updateGameAccount(
  userId: string,
  id: string,
  patch: Record<string, unknown>,
) {
  const previous = await findGameAccount(userId, id);

  await userMutation(userId, api.gameAccounts.update, {
    ...patch,
    id: previous._id,
  } as UserArgs<typeof api.gameAccounts.update>);

  const account = await findGameAccount(userId, id);

  invalidateRosters([
    ...previous.records,
    ...account.records,
  ]);

  return toGameAccount(account);
}

export async function deleteGameAccount(userId: string, id: string) {
  await userMutation(userId, api.gameAccounts.destroy, {
    id: id as Id<"gameAccount">,
  });
}
