"use client";

import { useTranslations } from "next-intl";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { ChartTooltipRow } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/chart-tooltip-row";
import { StatisticsSection } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/section";
import { ROLE_COLORS } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/colors";
import type { RankPoint } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/progress";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

export function RankChart({ points }: { points: RankPoint[] }) {
  const t = useTranslations();

  const format = useStatsFormat();

  return (
    <StatisticsSection
      title={t("tools.pvp.statistics.rank.title")}
      description={t("tools.pvp.statistics.rank.description")}
    >
      <ChartContainer
        className="aspect-auto h-64 w-full"
        config={{
          rank: {
            label: t("tools.pvp.statistics.rank.label"),
            color: ROLE_COLORS.all,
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
            reversed
            allowDecimals={false}
            domain={[
              1,
              "auto",
            ]}
            tickLine={false}
            axisLine={false}
            width={48}
            tickFormatter={(value: number) => format.number(value)}
          />

          <ChartTooltip
            content={
              <ChartTooltipContent
                labelFormatter={(_label, payload) =>
                  format.fullDay(payload?.[0]?.payload?.day)
                }
                formatter={(value) => (
                  <ChartTooltipRow
                    label={t("tools.pvp.statistics.rank.label")}
                    value={format.number(Number(value))}
                  />
                )}
              />
            }
          />

          <Line
            dataKey="rank"
            stroke="var(--color-rank)"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ChartContainer>
    </StatisticsSection>
  );
}
