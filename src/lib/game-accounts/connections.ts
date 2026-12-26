import {
  type AccountGroup,
  type GameAccountOverview,
  type MoveBlocker,
  moveBlocker,
  type RecordSummary,
  toAccountGroups,
} from "@/lib/game-accounts/groups";
import { isSingleRecord } from "@/lib/game-accounts/records";
import { suggestConnections } from "@/lib/game-accounts/suggest";
import type { Id } from "~convex/dataModel";

/**
 * The game account each legacy record will be linked to, by the record's id.
 * `null` is one the user disconnected, so it isn't suggested again.
 */
export type Connections = Record<string, Id<"gameAccount"> | null | undefined>;

export function connectedGroups(
  { accounts, legacyRecords }: GameAccountOverview,
  connections: Connections,
): AccountGroup[] {
  const groups = toAccountGroups({
    accounts,
  });

  for (const record of legacyRecords) {
    const group = groups.find(({ id }) => id && id === connections[record.id]);

    // The account may have changed in another tab since they were connected
    if (group && moveBlocker(record, group) === null) {
      group.added.push(record);
    }
  }

  return groups;
}

/** A connection that isn't saved yet can be replaced, so it's never in the way. */
export function connectBlocker(
  record: RecordSummary,
  group: AccountGroup,
): MoveBlocker | null {
  return moveBlocker(record, {
    ...group,
    added: [],
  });
}

export function connect(
  record: RecordSummary,
  accountId: Id<"gameAccount">,
  groups: AccountGroup[],
): Connections {
  const changes: Connections = {};

  if (isSingleRecord(record.table)) {
    const replaced = groups
      .find(({ id }) => id === accountId)
      ?.added.find(({ table }) => table === record.table);

    if (replaced) {
      changes[replaced.id] = null;
    }
  }

  changes[record.id] = accountId;

  return changes;
}

export function withSuggestions(
  overview: GameAccountOverview,
  chosen: Connections,
): Connections {
  const next = {
    ...chosen,
  };

  const groups = connectedGroups(overview, chosen);

  for (const { id, added } of suggestConnections(overview)) {
    const group = groups.find((candidate) => candidate.id === id);

    if (!id || !group) {
      continue;
    }

    for (const record of added) {
      if (
        next[record.id] === undefined &&
        moveBlocker(record, group) === null
      ) {
        next[record.id] = id;
        group.added.push(record);
      }
    }
  }

  return next;
}
