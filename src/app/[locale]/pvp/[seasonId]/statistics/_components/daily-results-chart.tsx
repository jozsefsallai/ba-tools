"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartTooltipRow } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/chart-tooltip-row";
import { ROLE_COLORS } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/colors";
import { dailyRecords } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/progress";
import type { SeasonMatch } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import type { PVPMatchType } from "@/lib/types";

const LOSS_COLORS = {
  light: "#d4d4d4",
  dark: "#525252",
};

type DailyResultsChartProps = {
  matches: SeasonMatch[];
  battleRole: PVPMatchType;
};

export function DailyResultsChart({
  matches,
  battleRole,
}: DailyResultsChartProps) {
  const t = useTranslations();

  const format = useStatsFormat();

  const days = useMemo(
    () => dailyRecords(matches, battleRole),
    [
      matches,
      battleRole,
    ],
  );

  return (
    <ChartContainer
      className="aspect-auto h-56 w-full"
      config={{
        wins: {
          label: t("tools.pvp.statistics.wins"),
          color: ROLE_COLORS[battleRole],
        },
        losses: {
          label: t("tools.pvp.statistics.losses"),
          theme: LOSS_COLORS,
        },
      }}
    >
      <BarChart
        accessibilityLayer
        data={days}
        margin={{
          top: 8,
          right: 8,
          left: 0,
        }}
      >
        <CartesianGrid vertical={false} />

        <XAxis
          dataKey="day"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={40}
          tickFormatter={format.day}
        />

        <YAxis
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
          width={32}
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
                  label={t(`tools.pvp.statistics.${name as "wins" | "losses"}`)}
                  value={String(value)}
                />
              )}
            />
          }
        />

        <ChartLegend itemSorter={null} content={<ChartLegendContent />} />

        <Bar
          dataKey="wins"
          stackId="results"
          fill="var(--color-wins)"
          maxBarSize={24}
          isAnimationActive={false}
        />

        <Bar
          dataKey="losses"
          stackId="results"
          fill="var(--color-losses)"
          maxBarSize={24}
          isAnimationActive={false}
        />
      </BarChart>
    </ChartContainer>
  );
}
