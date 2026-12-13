"use client";

import { useCallback, useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { STRIKER_SLOTS } from "@/app/[locale]/pvp/_lib/team";
import { ChartContainer } from "@/components/ui/chart";
import { useStudents } from "@/hooks/use-students";
import type { Doc } from "~convex/dataModel";

const CHART_CONFIG = {
  damage: {
    label: "Damage",
  },
};

const STRIKER_COLOR = "#f34a23";
const SPECIAL_COLOR = "#017efe";

export type PVPFormationDamageChartProps = {
  formation: Doc<"pvpMatchRecord">["ownTeam"];
  highestDamage: number;
};

export function PVPFormationDamageChart({
  formation,
  highestDamage,
}: PVPFormationDamageChartProps) {
  const { studentMap } = useStudents();

  const chartData = useMemo(
    () =>
      formation.map((item) => ({
        student: item.studentId,
        damage: item.damage ?? 0,
      })),
    [
      formation,
    ],
  );

  const StudentNameTick = useCallback(
    ({ x, y, payload }: any) => {
      const name = studentMap[payload.value]?.name ?? payload.value;
      const labels = name.split(" ") as string[];

      return (
        <g transform={`translate(${x},${y})`}>
          <text x={0} y={16} fill="#666" textAnchor="middle">
            {labels.map((label, index) => (
              <tspan key={index} x="0" dy={`${index === 0 ? 0 : 1.2}em`}>
                {label}
              </tspan>
            ))}
          </text>
        </g>
      );
    },
    [
      studentMap,
    ],
  );

  return (
    <ChartContainer
      config={CHART_CONFIG}
      className="w-[450px] h-[300px] max-md:w-full max-md:[&_.recharts-label]:text-[10px]"
    >
      <BarChart
        accessibilityLayer
        data={chartData}
        margin={{
          top: 20,
        }}
      >
        <CartesianGrid vertical={false} />

        <XAxis
          interval={0}
          dataKey="student"
          tick={StudentNameTick}
          tickLine={false}
          tickMargin={10}
          axisLine={false}
          height={50}
        />

        <YAxis
          hide
          type="number"
          domain={[
            0,
            highestDamage,
          ]}
        />

        <Bar
          dataKey="damage"
          fill="#ffffff"
          radius={4}
          barSize={30}
          label={{
            position: "top",
          }}
        >
          {chartData.map((_, index) => (
            <Cell
              key={`cell-${index}`}
              fill={index < STRIKER_SLOTS ? STRIKER_COLOR : SPECIAL_COLOR}
            />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
