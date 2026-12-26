import type { FunctionArgs, FunctionReturnType } from "convex/server";
import { isValidFriendCode } from "@/lib/friend-code";
import {
  isServerSupported,
  isSingleRecord,
  type RecordTable,
} from "@/lib/game-accounts/records";
import { type GameServer, isPvpSeasonAvailable } from "@/lib/types";
import type { api } from "~convex/api";
import type { Doc, Id } from "~convex/dataModel";

export type GameAccountOverview = FunctionReturnType<
  typeof api.gameAccounts.getOverview
>;

export type RecordSummary = GameAccountOverview["legacyRecords"][number];

export type GameAccountFields = Pick<
  Doc<"gameAccount">,
  "name" | "gameServer" | "friendCode" | "studentRepId"
>;

export type AccountGroup = GameAccountFields & {
  key: string;
  id?: Id<"gameAccount">;
  records: RecordSummary[];
  added: RecordSummary[];
};

export type MoveBlocker =
  | "unsupportedServer"
  | "season"
  | "taken"
  | "friendCode";

type RecordRef = FunctionArgs<
  typeof api.gameAccounts.setRecordAccount
>["record"];

export function recordServer(record: RecordSummary): GameServer | undefined {
  return "gameServer" in record ? record.gameServer : undefined;
}

export function isArchived(record: RecordSummary) {
  return "archived" in record && record.archived === true;
}

export function groupRecords({ records, added }: AccountGroup) {
  return [
    ...records,
    ...added,
  ];
}

function rosterOf(group: AccountGroup) {
  return groupRecords(group).find((record) => record.table === "roster");
}

export function rosterFriendCode(record: RecordSummary | undefined) {
  return record?.table === "roster" && isValidFriendCode(record.friendCode)
    ? record.friendCode
    : undefined;
}

export function groupFields(group: AccountGroup): GameAccountFields {
  const roster = rosterOf(group);

  return {
    name: group.name,
    gameServer: group.gameServer,
    friendCode: group.friendCode ?? rosterFriendCode(roster),
    studentRepId:
      group.studentRepId ??
      (roster?.table === "roster" ? roster.studentRepId : undefined),
  };
}

/** Rosters are found by their friend code, so they can't be without one. */
export function needsFriendCode(group: AccountGroup) {
  return (
    rosterOf(group) !== undefined && groupFields(group).friendCode === undefined
  );
}

export function hasRoomFor(group: AccountGroup, table: RecordTable) {
  return (
    !isSingleRecord(table) ||
    !groupRecords(group).some((record) => record.table === table)
  );
}

/** Records take the server of their account, whichever they had before. */
export function changesServer(
  record: RecordSummary,
  { gameServer }: Pick<AccountGroup, "gameServer">,
) {
  const current = recordServer(record);

  return current !== undefined && current !== gameServer;
}

export function serverBlocker(
  record: RecordSummary,
  gameServer: GameServer,
): MoveBlocker | null {
  if (!isServerSupported(record.table, gameServer)) {
    return "unsupportedServer";
  }

  if (
    record.table === "pvpSeason" &&
    record.seasonNumber !== undefined &&
    !isPvpSeasonAvailable(gameServer, record.seasonNumber)
  ) {
    return "season";
  }

  return null;
}

export function moveBlocker(
  record: RecordSummary,
  group: AccountGroup,
): MoveBlocker | null {
  const blockedServer = serverBlocker(record, group.gameServer);

  if (blockedServer) {
    return blockedServer;
  }

  if (!hasRoomFor(group, record.table)) {
    return "taken";
  }

  const friendCode = rosterFriendCode(record);

  if (friendCode && group.friendCode && friendCode !== group.friendCode) {
    return "friendCode";
  }

  return null;
}

export function toAccountGroups({
  accounts,
}: Pick<GameAccountOverview, "accounts">): AccountGroup[] {
  return accounts.map(
    ({ _id, name, gameServer, friendCode, studentRepId, records }) => ({
      key: _id,
      id: _id,
      name,
      gameServer,
      friendCode,
      studentRepId,
      records,
      added: [],
    }),
  );
}

export function recordRef({ table, id }: RecordSummary) {
  return {
    table,
    id,
  } as RecordRef;
}

export function toLinks(groups: AccountGroup[]) {
  return groups.flatMap(({ id, added }) =>
    id
      ? added.map((record) => ({
          record: recordRef(record),
          gameAccountId: id,
        }))
      : [],
  );
}
