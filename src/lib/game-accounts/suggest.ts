import {
  type AccountGroup,
  changesServer,
  type GameAccountOverview,
  groupRecords,
  hasRoomFor,
  isArchived,
  moveBlocker,
  type RecordSummary,
  recordServer,
  rosterFriendCode,
  toAccountGroups,
} from "@/lib/game-accounts/groups";
import type { RecordTable } from "@/lib/game-accounts/records";
import type { GameServer } from "@/lib/types";

type PvpLog = Extract<
  RecordSummary,
  {
    table: "pvpSeason";
  }
>;

type Suggestion = {
  groups: AccountGroup[];
  unsorted: RecordSummary[];
  canAddGroups: boolean;
};

function normalize(name: string | undefined) {
  return (name ?? "").trim().toLowerCase();
}

function hasSameName(record: RecordSummary, group: AccountGroup) {
  const name = normalize(record.name);

  return name !== "" && name === normalize(group.name);
}

function fits(record: RecordSummary, group: AccountGroup) {
  return !changesServer(record, group) && moveBlocker(record, group) === null;
}

function addGroup(
  { groups, unsorted, canAddGroups }: Suggestion,
  name: string,
  gameServer: GameServer,
  record: RecordSummary,
) {
  if (!canAddGroups) {
    unsorted.push(record);

    return;
  }

  groups.push({
    key: `new:${record.id}`,
    name,
    gameServer,
    records: [],
    added: [
      record,
    ],
  });
}

function rosterGroups(roster: RecordSummary, groups: AccountGroup[]) {
  const fitting = groups.filter((group) => fits(roster, group));
  const friendCode = rosterFriendCode(roster);

  const sameFriendCode = fitting.filter(
    (group) => friendCode !== undefined && group.friendCode === friendCode,
  );

  return sameFriendCode.length > 0
    ? sameFriendCode
    : fitting.filter((group) => hasSameName(roster, group));
}

function addRosters(
  suggestion: Suggestion,
  rosters: RecordSummary[],
  fallbackName: string,
) {
  const { groups, unsorted } = suggestion;

  for (const roster of rosters) {
    const candidates = rosterGroups(roster, groups);
    const gameServer = recordServer(roster);

    if (candidates.length === 1) {
      candidates[0].added.push(roster);
    } else if (candidates.length === 0 && gameServer) {
      addGroup(
        suggestion,
        roster.name?.trim() || fallbackName,
        gameServer,
        roster,
      );
    } else {
      unsorted.push(roster);
    }
  }
}

/**
 * Trackers go to the account of the same name and server first. One that's
 * left goes to the only account it can be of, whatever its name: people rarely
 * name an account the same everywhere. If every account on its server has one
 * already, it's of another account.
 */
function addTrackers(suggestion: Suggestion, trackers: RecordSummary[]) {
  const { groups, unsorted } = suggestion;

  const left: RecordSummary[] = [];

  for (const tracker of trackers) {
    const named = groups.filter(
      (group) => hasSameName(tracker, group) && fits(tracker, group),
    );

    if (named.length === 1) {
      named[0].added.push(tracker);
    } else {
      left.push(tracker);
    }
  }

  for (const tracker of left) {
    const gameServer = recordServer(tracker);
    const fitting = groups.filter((group) => fits(tracker, group));

    const hasRival = left.some(
      (other) =>
        other !== tracker &&
        recordServer(other) === gameServer &&
        !isArchived(other),
    );

    const isDuplicate = groups.some(
      (group) => group.gameServer === gameServer && hasSameName(tracker, group),
    );

    if (fitting.length === 1 && !hasRival) {
      fitting[0].added.push(tracker);
    } else if (
      fitting.length === 0 &&
      gameServer &&
      tracker.name?.trim() &&
      !isArchived(tracker) &&
      !isDuplicate
    ) {
      addGroup(suggestion, tracker.name.trim(), gameServer, tracker);
    } else {
      unsorted.push(tracker);
    }
  }
}

function hasLogOfSeason(group: AccountGroup, { seasonNumber }: PvpLog) {
  return groupRecords(group).some(
    (record) =>
      record.table === "pvpSeason" && record.seasonNumber === seasonNumber,
  );
}

/**
 * PVP logs have names of their own ("EU S9"), so they go by the account's name
 * in it, and then by server. Two logs of the same season can't both be of the
 * server's only account.
 */
function addPvpLogs(
  suggestion: Suggestion,
  logs: PvpLog[],
  fallbackName: string,
) {
  const { groups, unsorted } = suggestion;

  const accountGroups = [
    ...groups,
  ];

  for (const log of logs) {
    const onServer = groups.filter(
      ({ gameServer }) => gameServer === log.gameServer,
    );

    const named = accountGroups.filter(
      (group) =>
        group.gameServer === log.gameServer &&
        normalize(log.name).includes(normalize(group.name)),
    );

    if (named.length === 1) {
      named[0].added.push(log);
    } else if (onServer.length === 0) {
      addGroup(suggestion, fallbackName, log.gameServer, log);
    } else if (onServer.length === 1 && !hasLogOfSeason(onServer[0], log)) {
      onServer[0].added.push(log);
    } else {
      unsorted.push(log);
    }
  }
}

/** Gift inventories don't have a server, so only a name can tell them apart. */
function addGiftInventories(
  { groups, unsorted }: Suggestion,
  inventories: RecordSummary[],
) {
  for (const inventory of inventories) {
    const named = groups.filter(
      (group) =>
        hasSameName(inventory, group) && hasRoomFor(group, inventory.table),
    );

    if (named.length === 1) {
      named[0].added.push(inventory);
    } else if (inventories.length === 1 && groups.length === 1) {
      (moveBlocker(inventory, groups[0]) === null
        ? groups[0].added
        : unsorted
      ).push(inventory);
    } else {
      unsorted.push(inventory);
    }
  }
}

/**
 * Many records are on a server the user doesn't play on, since the tools start
 * on Japan. So a record whose server none of the accounts is on goes to the one
 * with its name.
 */
function addFromOtherServers({ groups, unsorted }: Suggestion) {
  for (const record of unsorted) {
    if (groups.some((group) => !changesServer(record, group))) {
      continue;
    }

    const named = groups.filter(
      (group) =>
        hasSameName(record, group) && moveBlocker(record, group) === null,
    );

    if (named.length === 1) {
      named[0].added.push(record);
    }
  }
}

/**
 * Sorts legacy records into the user's game accounts, and into new ones if
 * there's a name for those without any. It only proposes: whatever could belong
 * to more than one account stays unsorted.
 */
function suggestGroups(
  { accounts, legacyRecords }: GameAccountOverview,
  fallbackName: string | null,
): Suggestion {
  const suggestion: Suggestion = {
    groups: toAccountGroups({
      accounts,
    }),
    unsorted: [],
    canAddGroups: fallbackName !== null,
  };

  const newName = fallbackName ?? "";

  function recordsIn(table: RecordTable) {
    return legacyRecords
      .filter((record) => record.table === table)
      .sort((a, b) => Number(isArchived(a)) - Number(isArchived(b)));
  }

  addRosters(suggestion, recordsIn("roster"), newName);
  addTrackers(suggestion, recordsIn("recruitmentAccount"));
  addTrackers(suggestion, recordsIn("cafeAccount"));
  addPvpLogs(suggestion, recordsIn("pvpSeason") as PvpLog[], newName);
  addGiftInventories(suggestion, recordsIn("giftInventory"));

  return suggestion;
}

export function suggestNewAccounts(
  overview: GameAccountOverview,
  fallbackName: string,
) {
  return suggestGroups(overview, fallbackName).groups.filter(({ id }) => !id);
}

export function suggestConnections(overview: GameAccountOverview) {
  const suggestion = suggestGroups(overview, null);

  addFromOtherServers(suggestion);

  return suggestion.groups;
}
