"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import { ChartTooltipRow } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/chart-tooltip-row";
import { StatisticsSection } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/section";
import { useStatistics } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/statistics-provider";
import { ROLE_COLORS } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/colors";
import {
  WIN_RATE_MODES,
  type WinRateMode,
  winRateProgress,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/progress";
import { RECENT_BATTLES } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";
import { ChoiceToggle } from "@/components/common/choice-toggle";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import type { PVPMatchType } from "@/lib/types";

const RATE_TICKS = [
  0,
  0.25,
  0.5,
  0.75,
  1,
];

const MAX_DAYS_WITH_DOTS = 31;

const ROLES = [
  "attack",
  "defense",
] as const satisfies PVPMatchType[];

export function WinRateChart() {
  const t = useTranslations();

  const { matches, seasonMatches } = useStatistics();

  const format = useStatsFormat();

  const [mode, setMode] = useState<WinRateMode>("season");

  const points = useMemo(
    () =>
      winRateProgress({
        matches,
        seasonMatches,
        mode,
      }),
    [
      matches,
      seasonMatches,
      mode,
    ],
  );

  return (
    <StatisticsSection
      title={t("tools.pvp.statistics.progress.title")}
      description={t(`tools.pvp.statistics.progress.${mode}Hint`, {
        count: RECENT_BATTLES,
      })}
      action={
        <ChoiceToggle
          label={t("tools.pvp.statistics.progress.title")}
          value={mode}
          onChange={setMode}
          options={WIN_RATE_MODES.map((value) => ({
            value,
            label: t(`tools.pvp.statistics.progress.${value}`, {
              count: RECENT_BATTLES,
            }),
          }))}
        />
      }
    >
      <ChartContainer
        className="aspect-auto h-72 w-full"
        config={{
          attack: {
            label: t("tools.pvp.statistics.roles.attack"),
            color: ROLE_COLORS.attack,
          },
          defense: {
            label: t("tools.pvp.statistics.roles.defense"),
            color: ROLE_COLORS.defense,
          },
        }}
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
            dataKey="day"
            type="number"
            scale="time"
            domain={[
              "dataMin",
              "dataMax",
            ]}
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={40}
            tickFormatter={format.day}
          />

          <YAxis
            domain={[
              0,
              1,
            ]}
            ticks={RATE_TICKS}
            tickLine={false}
            axisLine={false}
            width={44}
            tickFormatter={(value: number) => format.percent(value)}
          />

          <ReferenceLine
            y={0.5}
            stroke="var(--muted-foreground)"
            strokeDasharray="6 4"
            strokeOpacity={0.6}
          />

          <ChartTooltip
            content={
              <ChartTooltipContent
                labelFormatter={(_label, payload) =>
                  format.fullDay(payload?.[0]?.payload?.day)
                }
                formatter={(value, name) => (
                  <ChartTooltipRow
                    color={`var(--color-${name})`}
                    label={t(
                      `tools.pvp.statistics.roles.${name as PVPMatchType}`,
                    )}
                    value={format.percent(Number(value), 1)}
                  />
                )}
              />
            }
          />

          <ChartLegend itemSorter={null} content={<ChartLegendContent />} />

          {ROLES.map((battleRole) => (
            <Line
              key={battleRole}
              dataKey={battleRole}
              stroke={`var(--color-${battleRole})`}
              strokeWidth={2}
              connectNulls
              isAnimationActive={false}
              dot={
                points.length <= MAX_DAYS_WITH_DOTS
                  ? {
                      r: 3,
                      fill: `var(--color-${battleRole})`,
                    }
                  : false
              }
            />
          ))}
        </LineChart>
      </ChartContainer>
    </StatisticsSection>
  );
}
