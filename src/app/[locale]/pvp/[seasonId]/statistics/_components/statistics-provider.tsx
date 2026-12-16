"use client";

import { startOfDay, subDays } from "date-fns";
import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useState,
} from "react";
import type { SeasonMatch } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import type { Doc } from "~convex/dataModel";

export const DATE_RANGES = [
  "season",
  "month",
  "week",
] as const;

const DATE_RANGE_DAYS: Record<Exclude<DateRange, "season">, number> = {
  month: 30,
  week: 7,
};

export type DateRange = (typeof DATE_RANGES)[number];

type StatisticsContextValue = {
  season: Doc<"pvpSeason">;
  matches: SeasonMatch[];
  seasonMatches: SeasonMatch[];
  range: DateRange;
  setRange: (range: DateRange) => void;
};

type StatisticsProviderProps = {
  season: Doc<"pvpSeason">;
  matches: SeasonMatch[];
  children: ReactNode;
};

const StatisticsContext = createContext<StatisticsContextValue | null>(null);

// Counted back from the newest match, so finished seasons have recent days too.
function matchesInRange(matches: SeasonMatch[], range: DateRange) {
  const newest = matches.at(-1);

  if (range === "season" || !newest) {
    return matches;
  }

  const start = startOfDay(
    subDays(newest.date, DATE_RANGE_DAYS[range] - 1),
  ).getTime();

  return matches.filter((match) => match.date >= start);
}

export function StatisticsProvider({
  season,
  matches,
  children,
}: StatisticsProviderProps) {
  const [range, setRange] = useState<DateRange>("season");

  const value = useMemo(
    () => ({
      season,
      matches: matchesInRange(matches, range),
      seasonMatches: matches,
      range,
      setRange,
    }),
    [
      season,
      matches,
      range,
    ],
  );

  return (
    <StatisticsContext.Provider value={value}>
      {children}
    </StatisticsContext.Provider>
  );
}

export function useStatistics() {
  const context = useContext(StatisticsContext);

  if (!context) {
    throw new Error("PVP statistics require StatisticsProvider");
  }

  return context;
}
