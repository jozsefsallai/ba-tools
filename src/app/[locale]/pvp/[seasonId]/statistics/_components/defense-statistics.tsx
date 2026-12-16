"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
import {
  Breakdown,
  StudentLabel,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_components/breakdown";
import { FindCounters } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/find-counters";
import { OpponentLabel } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/opponent-label";
import { RankGapBreakdown } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/rank-gap-breakdown";
import { RoleRecord } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/role-record";
import { useStatistics } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/statistics-provider";
import { StreakReadout } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/streak-readout";
import { TeamList } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/team-list";
import {
  battleCount,
  facedStudents,
  matchesByDay,
  matchesOfType,
  opponentStats,
  RELIABLE_BATTLES,
  sortByRecord,
  teamStats,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";
import { useStudents } from "@/hooks/use-students";

export function DefenseStatistics() {
  const t = useTranslations();

  const { season, matches } = useStatistics();
  const { studentMap } = useStudents();

  const format = useStatsFormat();

  const stats = useMemo(() => {
    const defenses = matchesOfType(matches, "defense");
    const students = sortByRecord(facedStudents(defenses), "worst");

    return {
      defenses,
      ownTeams: teamStats(defenses, "ownTeam"),
      attackers: teamStats(defenses, "opponentTeam"),
      strikers: students.filter(
        ({ item }) => studentMap[item]?.combatClass === "Main",
      ),
      specials: students.filter(
        ({ item }) => studentMap[item]?.combatClass === "Support",
      ),
      perDay: defenses.length / Math.max(1, matchesByDay(matches).size),
      // From every match, since attacks can tell who an opponent is
      opponents: opponentStats(matches)
        .map((opponent) => ({
          key: opponent.key,
          item: opponent,
          record: opponent.defense,
        }))
        .filter(({ record }) => battleCount(record) > 0),
    };
  }, [
    matches,
    studentMap,
  ]);

  return (
    <div className="flex min-w-0 flex-col gap-10">
      <div className="grid items-start gap-x-8 gap-y-6 lg:grid-cols-2">
        <RoleRecord matches={stats.defenses} battleRole="defense" />

        <StreakReadout
          matches={stats.defenses}
          items={[
            {
              label: t("tools.pvp.statistics.defense.perDay"),
              value: format.number(stats.perDay, 1),
            },
            {
              label: t("tools.pvp.statistics.defense.teamsUsed"),
              value: format.number(stats.ownTeams.length),
            },
          ]}
        />
      </div>

      <TeamList
        title={t("tools.pvp.statistics.defense.ownTeams")}
        description={t("tools.pvp.statistics.defense.ownTeamsHint")}
        teams={stats.ownTeams}
        battleRole="defense"
        renderAction={(team) => <FindCounters studentIds={team.studentIds} />}
      />

      <TeamList
        title={t("tools.pvp.statistics.defense.attackers")}
        description={t("tools.pvp.statistics.defense.attackersHint")}
        teams={stats.attackers}
        battleRole="defense"
        defaultSort="worst"
      />

      <div className="grid items-start gap-x-8 gap-y-10 lg:grid-cols-2">
        <Breakdown
          title={t("tools.pvp.statistics.defense.strikers")}
          description={t("tools.pvp.statistics.defense.studentsHint", {
            count: RELIABLE_BATTLES,
          })}
          entries={stats.strikers}
          battleRole="defense"
          renderLabel={(studentId) => <StudentLabel studentId={studentId} />}
        />

        <Breakdown
          title={t("tools.pvp.statistics.defense.specials")}
          description={t("tools.pvp.statistics.defense.studentsHint", {
            count: RELIABLE_BATTLES,
          })}
          entries={stats.specials}
          battleRole="defense"
          renderLabel={(studentId) => <StudentLabel studentId={studentId} />}
        />

        <Breakdown
          title={t("tools.pvp.statistics.defense.opponents")}
          description={t("tools.pvp.statistics.defense.opponentsHint")}
          entries={sortByRecord(stats.opponents, "battles")}
          battleRole="defense"
          renderLabel={(opponent) => (
            <OpponentLabel seasonId={season._id} opponent={opponent} />
          )}
        />

        <RankGapBreakdown matches={stats.defenses} battleRole="defense" />
      </div>
    </div>
  );
}
