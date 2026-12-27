import { useConvexAuth } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useQueryWithStatus } from "@/lib/convex";
import type { RecordTable } from "@/lib/game-accounts/records";
import { isServerSupported, isSingleRecord } from "@/lib/game-accounts/records";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

type OwnGameAccount = FunctionReturnType<
  typeof api.gameAccounts.getOwn
>[number];

export type LinkableRecord = {
  gameAccountId?: Id<"gameAccount">;
};

type NewRecordAccountOptions = {
  table: RecordTable;
  records: LinkableRecord[] | undefined;
  picked: Id<"gameAccount"> | null;
};

export function useGameAccounts() {
  const { isAuthenticated } = useConvexAuth();

  const query = useQueryWithStatus(
    api.gameAccounts.getOwn,
    isAuthenticated ? {} : "skip",
  );

  return {
    accounts: query.status === "success" ? query.data : undefined,
  };
}

// Anyone with a game account knows about them already, and may have left the
// rest of their data out on purpose.
export function useNeedsMigration() {
  const { isAuthenticated } = useConvexAuth();

  const { accounts } = useGameAccounts();

  const legacy = useQueryWithStatus(
    api.gameAccounts.hasLegacy,
    isAuthenticated ? {} : "skip",
  );

  return accounts?.length === 0 && legacy.data === true;
}

export function newRecordBlocker(
  account: OwnGameAccount,
  table: RecordTable,
  records: LinkableRecord[] | undefined,
) {
  if (!isServerSupported(table, account.gameServer)) {
    return "unsupportedServer";
  }

  const isTaken =
    isSingleRecord(table) &&
    records?.some(({ gameAccountId }) => gameAccountId === account._id);

  return isTaken ? "taken" : null;
}

export function useNewRecordAccount({
  table,
  records,
  picked,
}: NewRecordAccountOptions) {
  const { accounts } = useGameAccounts();

  const available = accounts?.filter(
    (account) => newRecordBlocker(account, table, records) === null,
  );

  if (available?.length === 1) {
    return available[0];
  }

  return available?.find(({ _id }) => _id === picked);
}
