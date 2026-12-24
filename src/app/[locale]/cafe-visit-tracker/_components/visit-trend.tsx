"use client";

import { usePaginatedQuery, useQuery } from "convex/react";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { useCafeStudentAliases } from "@/app/[locale]/cafe-visit-tracker/_components/shared";
import { StaleContent } from "@/components/common/stale-content";
import { StudentIconTile } from "@/components/common/student-icon-tile";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { useLastLoaded } from "@/hooks/use-last-loaded";
import { useStudents } from "@/hooks/use-students";
import { CAFES, type CafeNumber } from "@/lib/cafe-visits/cafes";
import {
  CAFE_CYCLES_PER_DAY,
  CAFE_DAY_MS,
  nextCafeMonthStart,
} from "@/lib/cafe-visits/cycles";
import {
  dailyTrend,
  monthlyTrend,
  withStudentModes,
} from "@/lib/cafe-visits/trend";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

// Eight hues that stay apart next to each other for color blind readers too,
// in both themes. More lines than this can't be told apart.
const LINE_COLORS = [
  {
    light: "#257de0",
    dark: "#338ced",
  },
  {
    light: "#f47230",
    dark: "#e76624",
  },
  {
    light: "#00b894",
    dark: "#00a888",
  },
  {
    light: "#f2a600",
    dark: "#d28e05",
  },
  {
    light: "#ee7fac",
    dark: "#e24d8b",
  },
  {
    light: "#008a17",
    dark: "#0aac23",
  },
  {
    light: "#6a4ce2",
    dark: "#9887ef",
  },
  {
    light: "#ec4647",
    dark: "#eb6263",
  },
];

const CHART_CONFIG: ChartConfig = Object.fromEntries(
  LINE_COLORS.map((theme, index) => [
    `line${index}`,
    {
      theme,
    },
  ]),
);

const MAX_DAYS_PER_MONTH = 31;
const MAX_POINTS_WITH_DOTS = 12;

type VisitTrendProps = {
  accountId: Id<"cafeAccount">;
  studentIds: string[];
  from: number | undefined;
  to: number | undefined;
  cafe?: CafeNumber;
  stale: boolean;
};

type Lines = (string | null)[];

function lineColor(index: number) {
  return `var(--color-line${index})`;
}

function trendHint(byDay: boolean, customRange: boolean) {
  if (!byDay) {
    return "trendMonthlyHint";
  }

  return customRange ? "trendRangeHint" : "trendDailyHint";
}

function initialLines(studentIds: string[]): Lines {
  return LINE_COLORS.map((_, index) => studentIds[index] ?? null);
}

/** Students who stay keep their color, and new ones get the free colors. */
function updateLines(lines: Lines, previousIds: string[], nextIds: string[]) {
  const next = lines.map((id) => (id && nextIds.includes(id) ? id : null));

  for (const id of nextIds) {
    const free = next.indexOf(null);

    if (free !== -1 && !previousIds.includes(id)) {
      next[free] = id;
    }
  }

  return next.some((id) => id !== null) ? next : initialLines(nextIds);
}

export function VisitTrend({
  accountId,
  studentIds,
  from,
  to,
  cafe,
  stale,
}: VisitTrendProps) {
  const t = useTranslations();

  const format = useFormatter();

  const { studentMap } = useStudents();
  const studentAliases = useCafeStudentAliases();

  // A student keeps their color while others are switched on and off
  const [lines, setLines] = useState(() => initialLines(studentIds));
  const [lineIds, setLineIds] = useState(studentIds);

  if (lineIds.join() !== studentIds.join()) {
    setLineIds(studentIds);
    setLines(updateLines(lines, lineIds, studentIds));
  }

  // A short range would be a point or two by month, so it's drawn by day
  const shortRange =
    from !== undefined &&
    to !== undefined &&
    to - from <= MAX_DAYS_PER_MONTH * CAFE_DAY_MS
      ? {
          from,
          to,
        }
      : undefined;

  const months = useQuery(
    api.cafeVisits.getStudentMonths,
    shortRange
      ? "skip"
      : {
          accountId,
          studentIds: withStudentModes(studentIds, studentAliases),
          from,
          to,
        },
  );

  const recorded = useMemo(
    () =>
      months?.filter(
        (month) =>
          ((cafe ? month.cafes[cafe - 1]?.cycles : month.cycles) ?? 0) > 0,
      ) ?? [],
    [
      months,
      cafe,
    ],
  );

  // A single recorded month is drawn by day too
  const onlyMonth =
    recorded.length === 1
      ? {
          from: Math.max(recorded[0].month, from ?? 0),
          to: Math.min(
            nextCafeMonthStart(recorded[0].month),
            to ?? Number.MAX_SAFE_INTEGER,
          ),
        }
      : undefined;

  const dailyRange = shortRange ?? onlyMonth;

  const { results: visits, status } = usePaginatedQuery(
    api.cafeVisits.listVisits,
    dailyRange
      ? {
          accountId,
          ...dailyRange,
        }
      : "skip",
    {
      initialNumItems: MAX_DAYS_PER_MONTH * CAFE_CYCLES_PER_DAY * CAFES.length,
    },
  );

  const daily = dailyRange !== undefined;
  const loading = daily ? status === "LoadingFirstPage" : !months;

  const loaded = useMemo(() => {
    if (loading) {
      return undefined;
    }

    const options = {
      studentIds,
      studentAliases,
      cafe,
    };

    return {
      byDay: daily,
      points: daily
        ? dailyTrend({
            ...options,
            visits,
          })
        : monthlyTrend({
            ...options,
            months: recorded,
          }),
    };
  }, [
    loading,
    daily,
    visits,
    recorded,
    studentIds,
    studentAliases,
    cafe,
  ]);

  const trend = useLastLoaded(loaded);

  if (trend?.points.length === 0) {
    return null;
  }

  const byDay = trend?.byDay ?? false;
  const hint = trendHint(byDay, to !== undefined);
  const points = trend?.points ?? [];

  const full = lines.every((id) => id !== null);

  function toggleLine(studentId: string) {
    const shown = lines.includes(studentId);
    const index = lines.indexOf(shown ? studentId : null);

    setLines(lines.with(index, shown ? null : studentId));
  }

  function formatTime(time: number) {
    if (byDay) {
      return format.dateTime(time, {
        month: "short",
        day: "numeric",
        timeZone: "Asia/Tokyo",
      });
    }

    return format.dateTime(time, {
      month: "short",
      year: "numeric",
      timeZone: "Asia/Tokyo",
    });
  }

  function formatRate(rate: number) {
    return format.number(rate, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="font-semibold">
          {t("tools.cafeVisitTracker.statistics.trendTitle")}
        </h2>

        <p className="text-sm text-muted-foreground">
          {t(`tools.cafeVisitTracker.statistics.${hint}`)}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {studentIds.map((studentId) => {
          const student = studentMap[studentId];
          const line = lines.indexOf(studentId);

          return (
            <button
              key={studentId}
              type="button"
              aria-pressed={line !== -1}
              disabled={line === -1 && full}
              onClick={() => toggleLine(studentId)}
              className="flex items-center gap-2 rounded-md border px-2 py-1 text-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed aria-[pressed=false]:opacity-50"
            >
              <TrendSwatch line={line} />

              {student && (
                <StudentIconTile student={student} className="size-6" />
              )}

              {student?.name ?? studentId}
            </button>
          );
        })}
      </div>

      <StaleContent stale={stale || loading}>
        <ChartContainer
          className="aspect-auto h-72 w-full"
          config={CHART_CONFIG}
        >
          <LineChart
            accessibilityLayer
            data={points}
            margin={{
              top: 8,
              right: 16,
              left: 0,
            }}
          >
            <CartesianGrid vertical={false} />

            <XAxis
              dataKey="time"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={40}
              tickFormatter={formatTime}
            />

            <YAxis
              domain={[
                0,
                "auto",
              ]}
              tickLine={false}
              axisLine={false}
              width={44}
              tickFormatter={(value: number) => format.number(value)}
            />

            <ChartTooltip
              content={({ active, label, payload }) => (
                <ChartTooltipContent
                  active={active}
                  label={label}
                  payload={payload?.toSorted(
                    (a, b) => Number(b.value) - Number(a.value),
                  )}
                  labelFormatter={(_label, payload) =>
                    payload?.[0] ? formatTime(payload[0].payload.time) : null
                  }
                  formatter={(value, name) => (
                    <div className="flex w-full items-center justify-between gap-4">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <TrendSwatch line={lines.indexOf(String(name))} />
                        {studentMap[String(name)]?.name ?? name}
                      </span>

                      <span className="font-medium tabular-nums">
                        {formatRate(Number(value))}
                      </span>
                    </div>
                  )}
                />
              )}
            />

            {lines.map((studentId, index) => {
              if (!studentId) {
                return null;
              }

              return (
                <Line
                  key={studentId}
                  name={studentId}
                  dataKey={`rates.${studentId}`}
                  stroke={lineColor(index)}
                  strokeWidth={2}
                  connectNulls
                  isAnimationActive={false}
                  dot={
                    points.length <= MAX_POINTS_WITH_DOTS
                      ? {
                          r: 3,
                          fill: lineColor(index),
                        }
                      : false
                  }
                />
              );
            })}
          </LineChart>
        </ChartContainer>
      </StaleContent>
    </section>
  );
}

// The legend sits outside the chart, so it can't use the chart's color variables
function TrendSwatch({ line }: { line: number }) {
  const colors = LINE_COLORS[line];

  if (!colors) {
    return <span className="size-2.5 rounded-[2px] border" />;
  }

  return (
    <>
      <span
        className="size-2.5 rounded-[2px] dark:hidden"
        style={{
          backgroundColor: colors.light,
        }}
      />

      <span
        className="size-2.5 rounded-[2px] not-dark:hidden"
        style={{
          backgroundColor: colors.dark,
        }}
      />
    </>
  );
}
