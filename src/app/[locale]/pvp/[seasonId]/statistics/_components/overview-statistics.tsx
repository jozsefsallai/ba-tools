"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { DailyResultsChart } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/daily-results-chart";
import { RankChart } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/rank-chart";
import { RoleRecord } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/role-record";
import { StatisticsSection } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/section";
import { useStatistics } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/statistics-provider";
import { WinRateChart } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/win-rate-chart";
import { rankProgress } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/progress";
import {
  matchesByDay,
  matchesOfType,
  recordOf,
  streaksOf,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";
import { Readout } from "@/components/common/readout";

export function OverviewStatistics() {
  const t = useTranslations();

  const { matches } = useStatistics();

  const format = useStatsFormat();

  const stats = useMemo(() => {
    const attacks = matchesOfType(matches, "attack");
    const defenses = matchesOfType(matches, "defense");

    const attackDays = [
      ...matchesByDay(attacks).values(),
    ];

    return {
      attacks,
      defenses,
      days: matchesByDay(matches).size,
      attackDays: attackDays.length,
      flawlessDays: attackDays.filter((day) => recordOf(day).losses === 0)
        .length,
      attackStreak: streaksOf(attacks).longest.wins,
      defenseStreak: streaksOf(defenses).longest.wins,
      ranks: rankProgress(matches),
      bestRank: Math.min(
        ...matches.flatMap((match) =>
          match.ownRank
            ? [
                match.ownRank,
              ]
            : [],
        ),
      ),
    };
  }, [
    matches,
  ]);

  const total = recordOf(matches);
  const latestRank = stats.ranks.at(-1);

  const ranks = latestRank
    ? [
        {
          label: t("tools.pvp.statistics.overview.bestRank"),
          value: format.number(stats.bestRank),
        },
        {
          label: t("tools.pvp.statistics.overview.latestRank"),
          detail: format.day(latestRank.day),
          value: format.number(latestRank.rank),
        },
      ]
    : [];

  return (
    <div className="flex min-w-0 flex-col gap-10">
      <div className="grid gap-4 lg:grid-cols-2">
        <RoleRecord matches={stats.attacks} battleRole="attack" />
        <RoleRecord matches={stats.defenses} battleRole="defense" />
      </div>

      <WinRateChart />

      <div className="grid gap-x-8 gap-y-10 lg:grid-cols-2">
        <StatisticsSection title={t("tools.pvp.statistics.daily.attack")}>
          <DailyResultsChart matches={matches} battleRole="attack" />
        </StatisticsSection>

        <StatisticsSection title={t("tools.pvp.statistics.daily.defense")}>
          <DailyResultsChart matches={matches} battleRole="defense" />
        </StatisticsSection>
      </div>

      {stats.ranks.length > 1 && <RankChart points={stats.ranks} />}

      <StatisticsSection title={t("tools.pvp.statistics.overview.summary")}>
        <Readout
          className="gap-x-10 border-t sm:columns-2"
          items={[
            {
              label: t("tools.pvp.statistics.overview.allBattles"),
              detail: t("tools.pvp.statistics.overview.won", {
                rate: format.rate(total, 1),
              }),
              value: format.number(matches.length),
            },
            {
              label: t("tools.pvp.statistics.overview.activeDays"),
              value: format.number(stats.days),
            },
            {
              label: t("tools.pvp.statistics.overview.battlesPerDay"),
              value: format.number(matches.length / stats.days, 1),
            },
            {
              label: t("tools.pvp.statistics.overview.flawlessDays"),
              detail: t("tools.pvp.statistics.overview.ofDays", {
                count: stats.attackDays,
              }),
              value: format.number(stats.flawlessDays),
            },
            {
              label: t("tools.pvp.statistics.overview.attackStreak"),
              value: format.number(stats.attackStreak),
            },
            {
              label: t("tools.pvp.statistics.overview.defenseStreak"),
              value: format.number(stats.defenseStreak),
            },
            ...ranks,
          ]}
        />
      </StatisticsSection>
    </div>
  );
}
