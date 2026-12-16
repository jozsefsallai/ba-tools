import type { FunctionReturnType } from "convex/server";
import { startOfDay } from "date-fns";
import type { PVPMatchType } from "@/lib/types";
import type { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

export const RECENT_BATTLES = 20;

export const RELIABLE_BATTLES = 5;

export const RECORD_SORTS = [
  "battles",
  "best",
  "worst",
] as const;

const RANK_GAPS = [
  {
    from: 0,
    to: 0.05,
  },
  {
    from: 0.05,
    to: 0.1,
  },
  {
    from: 0.1,
    to: 0.2,
  },
  {
    from: 0.2,
    to: 1,
  },
];

export type SeasonMatch = FunctionReturnType<
  typeof api.pvp.listMatchesForStatistics
>["matches"][number];

export type BattleRecord = {
  wins: number;
  losses: number;
};

export type Keyed<Item> = {
  key: string;
  item: Item;
  record: BattleRecord;
};

export type TeamStats = {
  key: string;
  studentIds: SeasonMatch["ownTeam"];
  record: BattleRecord;
  firstUsedAt: number;
  lastUsedAt: number;
};

export type Streak = {
  won: boolean;
  length: number;
};

export type OpponentStats = {
  key: string;
  name: string;
  studentRepId?: string;
  presetId?: Id<"pvpEnemyPreset">;
  attack: BattleRecord;
  defense: BattleRecord;
  lastMetAt: number;
};

export type RecordSort = (typeof RECORD_SORTS)[number];

type LinkedPresets = Map<
  string,
  Map<Id<"pvpEnemyPreset">, Set<string | undefined>>
>;

type Recorded = {
  record: BattleRecord;
};

export function emptyRecord(): BattleRecord {
  return {
    wins: 0,
    losses: 0,
  };
}

export function addResult(record: BattleRecord, won: boolean) {
  if (won) {
    record.wins += 1;
  } else {
    record.losses += 1;
  }
}

export function battleCount({ wins, losses }: BattleRecord) {
  return wins + losses;
}

export function winRate(record: BattleRecord) {
  const battles = battleCount(record);

  return battles === 0 ? null : record.wins / battles;
}

export function sumRecords(first: BattleRecord, second: BattleRecord) {
  return {
    wins: first.wins + second.wins,
    losses: first.losses + second.losses,
  };
}

export function recordOf(matches: SeasonMatch[]) {
  const record = emptyRecord();

  for (const match of matches) {
    addResult(record, match.won);
  }

  return record;
}

export function matchesOfType(matches: SeasonMatch[], matchType: PVPMatchType) {
  return matches.filter((match) => match.matchType === matchType);
}

// Win rates from too few battles come last whichever way they're sorted, or
// teams used once would fill both ends.
function compareRecords(
  first: BattleRecord,
  second: BattleRecord,
  sort: RecordSort,
) {
  const [firstBattles, secondBattles] = [
    battleCount(first),
    battleCount(second),
  ];

  const byBattles = secondBattles - firstBattles;

  if (sort === "battles") {
    return byBattles;
  }

  const byReliability =
    Number(secondBattles >= RELIABLE_BATTLES) -
    Number(firstBattles >= RELIABLE_BATTLES);

  const byWinRate = (winRate(second) ?? 0) - (winRate(first) ?? 0);

  return (
    byReliability || (sort === "best" ? byWinRate : -byWinRate) || byBattles
  );
}

export function sortByRecord<Item extends Recorded>(
  items: Item[],
  sort: RecordSort,
) {
  return items.toSorted((a, b) => compareRecords(a.record, b.record, sort));
}

export function teamKey(studentIds: SeasonMatch["ownTeam"]) {
  return studentIds.map((id) => id ?? "").join(",");
}

export function teamStats(
  matches: SeasonMatch[],
  side: "ownTeam" | "opponentTeam",
) {
  const teams = new Map<string, TeamStats>();

  for (const match of matches) {
    const studentIds = match[side];

    if (!studentIds.some(Boolean)) {
      continue;
    }

    const key = teamKey(studentIds);

    const team = teams.get(key) ?? {
      key,
      studentIds,
      record: emptyRecord(),
      firstUsedAt: match.date,
      lastUsedAt: match.date,
    };

    addResult(team.record, match.won);
    team.lastUsedAt = match.date;
    teams.set(key, team);
  }

  return [
    ...teams.values(),
  ];
}

export function groupRecords<Item>(
  matches: SeasonMatch[],
  groupOf: (match: SeasonMatch) =>
    | {
        key: string;
        item: Item;
      }
    | null
    | undefined,
) {
  const groups = new Map<string, Keyed<Item>>();

  for (const match of matches) {
    const group = groupOf(match);

    if (!group) {
      continue;
    }

    const entry = groups.get(group.key) ?? {
      ...group,
      record: emptyRecord(),
    };

    addResult(entry.record, match.won);
    groups.set(group.key, entry);
  }

  return [
    ...groups.values(),
  ];
}

export function countStudents(
  entries: Map<string, Keyed<string>>,
  studentIds: SeasonMatch["ownTeam"],
  won: boolean,
) {
  for (const studentId of studentIds) {
    if (!studentId) {
      continue;
    }

    const entry = entries.get(studentId) ?? {
      key: studentId,
      item: studentId,
      record: emptyRecord(),
    };

    addResult(entry.record, won);
    entries.set(studentId, entry);
  }
}

export function facedStudents(matches: SeasonMatch[]) {
  const students = new Map<string, Keyed<string>>();

  for (const match of matches) {
    countStudents(students, match.opponentTeam, match.won);
  }

  return [
    ...students.values(),
  ];
}

// Relative to the attacker's rank, like the range the game offers opponents from
export function rankGapRecords(matches: SeasonMatch[]) {
  const records = groupRecords(matches, (match) => {
    const { ownRank, opponentRank } = match;

    if (!ownRank || !opponentRank) {
      return null;
    }

    const [attacker, defender] =
      match.matchType === "attack"
        ? [
            ownRank,
            opponentRank,
          ]
        : [
            opponentRank,
            ownRank,
          ];

    const gap = (attacker - defender) / attacker;
    const group = RANK_GAPS.findLast(({ from }) => gap > from);

    return (
      group && {
        key: String(group.from),
        item: group,
      }
    );
  });

  return records.toSorted((a, b) => a.item.from - b.item.from);
}

export function streaksOf(matches: SeasonMatch[]) {
  const longest = emptyRecord();
  let current = null as Streak | null;

  for (const { won } of matches) {
    current = {
      won,
      length: current?.won === won ? current.length + 1 : 1,
    };

    if (won) {
      longest.wins = Math.max(longest.wins, current.length);
    } else {
      longest.losses = Math.max(longest.losses, current.length);
    }
  }

  return {
    current,
    longest,
  };
}

export function matchesByDay(matches: SeasonMatch[]) {
  const days = new Map<number, SeasonMatch[]>();

  for (const match of matches) {
    const day = startOfDay(match.date).getTime();
    const dayMatches = days.get(day) ?? [];

    dayMatches.push(match);
    days.set(day, dayMatches);
  }

  return days;
}

function linkedPresets(matches: SeasonMatch[]) {
  const presets: LinkedPresets = new Map();

  for (const match of matches) {
    const { opponentName, enemyPresetId, opponentStudentRepId } = match;

    if (!opponentName || !enemyPresetId) {
      continue;
    }

    const named = presets.get(opponentName) ?? new Map();
    const students = named.get(enemyPresetId) ?? new Set();

    students.add(opponentStudentRepId);
    named.set(enemyPresetId, students);
    presets.set(opponentName, named);
  }

  return presets;
}

// Different opponents can have the same name. The student they show tells them
// apart, unless more than one of them showed it.
function presetOf(match: SeasonMatch, presets: LinkedPresets) {
  if (match.enemyPresetId || !match.opponentName) {
    return match.enemyPresetId;
  }

  const named = [
    ...(presets.get(match.opponentName) ?? []),
  ];

  const candidates =
    named.length > 1
      ? named.filter(([, students]) => students.has(match.opponentStudentRepId))
      : named;

  return candidates.length === 1 ? candidates[0][0] : undefined;
}

export function opponentStats(matches: SeasonMatch[]) {
  const presets = linkedPresets(matches);
  const opponents = new Map<string, OpponentStats>();

  for (const match of matches) {
    if (!match.opponentName) {
      continue;
    }

    const presetId = presetOf(match, presets);
    const key = presetId ?? match.opponentName;

    const opponent = opponents.get(key) ?? {
      key,
      name: match.opponentName,
      attack: emptyRecord(),
      defense: emptyRecord(),
      lastMetAt: match.date,
    };

    addResult(opponent[match.matchType], match.won);

    opponents.set(key, {
      ...opponent,
      name: match.opponentName,
      studentRepId: match.opponentStudentRepId ?? opponent.studentRepId,
      presetId,
      lastMetAt: match.date,
    });
  }

  return [
    ...opponents.values(),
  ];
}
