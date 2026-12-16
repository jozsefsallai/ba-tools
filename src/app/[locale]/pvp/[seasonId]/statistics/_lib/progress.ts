import { addDays, startOfDay } from "date-fns";
import {
  addResult,
  type BattleRecord,
  emptyRecord,
  matchesByDay,
  matchesOfType,
  RECENT_BATTLES,
  recordOf,
  type SeasonMatch,
  winRate,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import type { PVPMatchType } from "@/lib/types";

export const WIN_RATE_MODES = [
  "season",
  "recent",
] as const;

const MATCH_TYPES = [
  "attack",
  "defense",
] as const satisfies PVPMatchType[];

export type WinRateMode = (typeof WIN_RATE_MODES)[number];

export type WinRatePoint = {
  day: number;
  attack: number | null;
  defense: number | null;
};

export type DayRecord = BattleRecord & {
  day: number;
};

export type RankPoint = {
  day: number;
  rank: number;
};

type WinRateProgressOptions = {
  matches: SeasonMatch[];
  seasonMatches: SeasonMatch[];
  mode: WinRateMode;
};

export function winRateProgress({
  matches,
  seasonMatches,
  mode,
}: WinRateProgressOptions): WinRatePoint[] {
  const firstDay = startOfDay(matches[0].date).getTime();
  const days = matchesByDay(mode === "season" ? matches : seasonMatches);

  const fought: Record<PVPMatchType, SeasonMatch[]> = {
    attack: [],
    defense: [],
  };

  const totals: Record<PVPMatchType, BattleRecord> = {
    attack: emptyRecord(),
    defense: emptyRecord(),
  };

  const points = Array.from(days, ([day, dayMatches]) => {
    const point: WinRatePoint = {
      day,
      attack: null,
      defense: null,
    };

    for (const match of dayMatches) {
      fought[match.matchType].push(match);
      addResult(totals[match.matchType], match.won);
    }

    for (const type of MATCH_TYPES) {
      if (!dayMatches.some((match) => match.matchType === type)) {
        continue;
      }

      point[type] = winRate(
        mode === "season"
          ? totals[type]
          : recordOf(fought[type].slice(-RECENT_BATTLES)),
      );
    }

    return point;
  });

  return points.filter(({ day }) => day >= firstDay);
}

export function dailyRecords(
  matches: SeasonMatch[],
  matchType: PVPMatchType,
): DayRecord[] {
  const first = matches.at(0);
  const last = matches.at(-1);

  if (!first || !last) {
    return [];
  }

  const byDay = matchesByDay(matchesOfType(matches, matchType));
  const records: DayRecord[] = [];

  for (
    let day = startOfDay(first.date);
    day.getTime() <= last.date;
    day = startOfDay(addDays(day, 1))
  ) {
    records.push({
      day: day.getTime(),
      ...recordOf(byDay.get(day.getTime()) ?? []),
    });
  }

  return records;
}

export function rankProgress(matches: SeasonMatch[]): RankPoint[] {
  return Array.from(matchesByDay(matches), ([day, dayMatches]) => ({
    day,
    rank: dayMatches.findLast((match) => match.ownRank)?.ownRank ?? 0,
  })).filter((point) => point.rank > 0);
}
