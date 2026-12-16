"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { STRIKER_SLOTS } from "@/app/[locale]/pvp/_lib/team";
import {
  Breakdown,
  StudentLabel,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_components/breakdown";
import { FindCounters } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/find-counters";
import { RankGapBreakdown } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/rank-gap-breakdown";
import { RoleRecord } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/role-record";
import { SpecialsLabel } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/specials-label";
import { useStatistics } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/statistics-provider";
import { StreakReadout } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/streak-readout";
import { TeamList } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/team-list";
import { TypeLabel } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/type-label";
import {
  groupRecords,
  matchesOfType,
  sortByRecord,
  teamKey,
  teamStats,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";
import { useStudents } from "@/hooks/use-students";

export function AttackStatistics() {
  const t = useTranslations();

  const { matches } = useStatistics();
  const { studentMap } = useStudents();

  const format = useStatsFormat();

  const stats = useMemo(() => {
    const attacks = matchesOfType(matches, "attack");

    return {
      attacks,
      ownTeams: teamStats(attacks, "ownTeam"),
      defenses: teamStats(attacks, "opponentTeam"),
      frontStrikers: groupRecords(attacks, ({ opponentTeam: [front] }) =>
        front
          ? {
              key: front,
              item: front,
            }
          : null,
      ),
      specials: groupRecords(attacks, ({ opponentTeam }) => {
        const specials = opponentTeam.slice(STRIKER_SLOTS);

        return specials.some(Boolean)
          ? {
              key: teamKey(specials),
              item: specials,
            }
          : null;
      }),
      frontArmor: groupRecords(attacks, ({ opponentTeam: [front] }) => {
        const type = front ? studentMap[front]?.defenseType : undefined;

        return type
          ? {
              key: type,
              item: type,
            }
          : null;
      }),
    };
  }, [
    matches,
    studentMap,
  ]);

  return (
    <div className="flex min-w-0 flex-col gap-10">
      <div className="grid items-start gap-x-8 gap-y-6 lg:grid-cols-2">
        <RoleRecord matches={stats.attacks} battleRole="attack" />

        <StreakReadout
          matches={stats.attacks}
          items={[
            {
              label: t("tools.pvp.statistics.attack.teamsUsed"),
              value: format.number(stats.ownTeams.length),
            },
            {
              label: t("tools.pvp.statistics.attack.defensesMet"),
              value: format.number(stats.defenses.length),
            },
          ]}
        />
      </div>

      <TeamList
        title={t("tools.pvp.statistics.attack.ownTeams")}
        description={t("tools.pvp.statistics.attack.ownTeamsHint")}
        teams={stats.ownTeams}
        battleRole="attack"
      />

      <TeamList
        title={t("tools.pvp.statistics.attack.defenses")}
        description={t("tools.pvp.statistics.attack.defensesHint")}
        teams={stats.defenses}
        battleRole="attack"
        defaultSort="worst"
        renderAction={(team) => <FindCounters studentIds={team.studentIds} />}
      />

      <div className="grid items-start gap-x-8 gap-y-10 lg:grid-cols-2">
        <Breakdown
          title={t("tools.pvp.statistics.attack.frontStriker")}
          description={t("tools.pvp.statistics.attack.frontStrikerHint")}
          entries={sortByRecord(stats.frontStrikers, "battles")}
          battleRole="attack"
          renderLabel={(studentId) => <StudentLabel studentId={studentId} />}
        />

        <Breakdown
          title={t("tools.pvp.statistics.attack.specials")}
          description={t("tools.pvp.statistics.attack.specialsHint")}
          entries={sortByRecord(stats.specials, "battles")}
          battleRole="attack"
          renderLabel={(studentIds) => (
            <SpecialsLabel studentIds={studentIds} />
          )}
        />

        <Breakdown
          title={t("tools.pvp.statistics.attack.frontArmor")}
          description={t("tools.pvp.statistics.attack.frontArmorHint")}
          entries={sortByRecord(stats.frontArmor, "battles")}
          battleRole="attack"
          renderLabel={(type) => <TypeLabel kind="defenseType" type={type} />}
        />

        <RankGapBreakdown matches={stats.attacks} battleRole="attack" />
      </div>
    </div>
  );
}
