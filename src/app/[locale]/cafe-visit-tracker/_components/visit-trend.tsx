"use client";

import { usePaginatedQuery, useQuery } from "convex/react";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { useCafeStudentAliases } from "@/app/[locale]/cafe-visit-tracker/_components/shared";
import { StudentIconTile } from "@/components/common/student-icon-tile";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { useStudents } from "@/hooks/use-students";
import { CAFES, type CafeNumber } from "@/lib/cafe-visits/cafes";
import {
  CAFE_CYCLES_PER_DAY,
  nextCafeMonthStart,
} from "@/lib/cafe-visits/cycles";
import {
  dailyTrend,
  monthlyTrend,
  withStudentModes,
} from "@/lib/cafe-visits/trend";
import { browserTimeZone } from "@/lib/date";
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
  cafe?: CafeNumber;
};

function lineColor(index: number) {
  return `var(--color-line${index})`;
}

export function VisitTrend({
  accountId,
  studentIds,
  from,
  cafe,
}: VisitTrendProps) {
  const t = useTranslations();

  const format = useFormatter();

  const { studentMap } = useStudents();
  const studentAliases = useCafeStudentAliases();

  // A student keeps their color while others are switched on and off
  const [lines, setLines] = useState<(string | null)[]>(() =>
    LINE_COLORS.map((_, index) => studentIds[index] ?? null),
  );

  const months = useQuery(api.cafeVisits.getStudentMonths, {
    accountId,
    studentIds: withStudentModes(studentIds, studentAliases),
    from,
  });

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

  // One month is a single point, so it's drawn by day instead
  const onlyMonth = recorded.length === 1 ? recorded[0].month : undefined;

  const { results: visits, status } = usePaginatedQuery(
    api.cafeVisits.listVisits,
    onlyMonth === undefined
      ? "skip"
      : {
          accountId,
          from: onlyMonth,
          to: nextCafeMonthStart(onlyMonth),
        },
    {
      initialNumItems: MAX_DAYS_PER_MONTH * CAFE_CYCLES_PER_DAY * CAFES.length,
    },
  );

  const byDay = onlyMonth !== undefined;

  const points = useMemo(() => {
    if (byDay) {
      return dailyTrend({
        visits,
        studentIds,
        studentAliases,
        cafe,
      });
    }

    return monthlyTrend({
      months: recorded,
      studentIds,
      studentAliases,
      cafe,
    });
  }, [
    byDay,
    visits,
    recorded,
    studentIds,
    studentAliases,
    cafe,
  ]);

  const loading = !months || (byDay && status === "LoadingFirstPage");

  if (!loading && points.length === 0) {
    return null;
  }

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
        timeZone: browserTimeZone(),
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
          {byDay
            ? t("tools.cafeVisitTracker.statistics.trendDailyHint")
            : t("tools.cafeVisitTracker.statistics.trendMonthlyHint")}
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

      <ChartContainer className="aspect-auto h-72 w-full" config={CHART_CONFIG}>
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
