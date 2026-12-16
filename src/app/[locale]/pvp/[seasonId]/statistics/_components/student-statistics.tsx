"use client";

import { useQuery } from "convex/react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { StatisticsSection } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/section";
import {
  SortedHint,
  SortSelect,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_components/sort-select";
import { useStatistics } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/statistics-provider";
import { StudentUsageList } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/student-usage-list";
import { TypeShares } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/type-shares";
import {
  battleCount,
  RECORD_SORTS,
  type RecordSort,
  sortByRecord,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import {
  publicStudentUsage,
  strikerTypeCounts,
  studentUsage,
  USAGE_ROLES,
  USAGE_SCOPES,
  type UsageRole,
  type UsageScope,
  usageInRole,
  usageRate,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/students";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";
import { ChoiceToggle } from "@/components/common/choice-toggle";
import { EmptyNotice } from "@/components/common/empty-state";
import { PagedItems } from "@/components/common/paged-items";
import { useStudents } from "@/hooks/use-students";
import { api } from "~convex/api";
import type { CombatClass } from "~prisma";

const STUDENTS_PER_PAGE = 20;

const COMBAT_CLASSES = [
  "Main",
  "Support",
] as const satisfies CombatClass[];

const NO_PUBLIC_USAGE = {
  battles: 0,
  attackWins: 0,
  students: [],
};

export function StudentStatistics() {
  const t = useTranslations();

  const { season, matches } = useStatistics();
  const { studentMap } = useStudents();

  const [scope, setScope] = useState<UsageScope>("own");
  const [battleRole, setBattleRole] = useState<UsageRole>("all");
  const [combatClass, setCombatClass] =
    useState<(typeof COMBAT_CLASSES)[number]>("Main");
  const [sort, setSort] = useState<RecordSort>("battles");

  const format = useStatsFormat();

  const publicUsage = useQuery(
    api.pvpStats.getStudentUsage,
    season.seasonNumber
      ? {
          seasonNumber: season.seasonNumber,
        }
      : "skip",
  );

  const stats = useMemo(
    () => ({
      own: studentUsage(matches, "own"),
      opponent: studentUsage(matches, "opponent"),
      everyone: publicStudentUsage(publicUsage ?? NO_PUBLIC_USAGE),
    }),
    [
      matches,
      publicUsage,
    ],
  );

  function emptyMessage() {
    if (scope !== "everyone" || publicUsage?.battles) {
      return t("tools.pvp.statistics.noData");
    }

    if (publicUsage === undefined) {
      return t("tools.pvp.statistics.students.publicLoading");
    }

    return t(
      publicUsage === null
        ? "tools.pvp.statistics.students.publicPreparing"
        : "tools.pvp.statistics.students.noPublicData",
    );
  }

  const { students, topRate } = useMemo(() => {
    const used = [
      ...stats[scope].students.values(),
    ]
      .filter(
        (usage) => studentMap[usage.studentId]?.combatClass === combatClass,
      )
      .map((usage) => ({
        usage,
        record: usageInRole(usage, battleRole).record,
      }))
      .filter(({ record }) => battleCount(record) > 0);

    return {
      students: sortByRecord(used, sort).map(({ usage }) => usage),
      topRate: Math.max(
        ...used.map(
          ({ usage }) =>
            usageRate(stats[scope], usage.studentId, battleRole) ?? 0,
        ),
      ),
    };
  }, [
    stats,
    scope,
    battleRole,
    combatClass,
    sort,
    studentMap,
  ]);

  const attackTypes = strikerTypeCounts(
    stats[scope],
    battleRole,
    studentMap,
    "attackType",
  );

  const armorTypes = strikerTypeCounts(
    stats[scope],
    battleRole,
    studentMap,
    "defenseType",
  );

  return (
    <div className="flex min-w-0 flex-col gap-10">
      <StatisticsSection
        title={t(`tools.pvp.statistics.students.titles.${scope}`)}
        description={t(`tools.pvp.statistics.students.descriptions.${scope}`, {
          count: publicUsage?.battles ?? 0,
          rate: format.percent(
            publicUsage?.battles
              ? publicUsage.attackWins / publicUsage.battles
              : null,
          ),
        })}
        action={
          <div className="flex flex-wrap gap-2">
            <ChoiceToggle
              label={t("tools.pvp.statistics.students.scopeLabel")}
              value={scope}
              onChange={setScope}
              options={USAGE_SCOPES.filter(
                (value) => value !== "everyone" || season.seasonNumber,
              ).map((value) => ({
                value,
                label: t(`tools.pvp.statistics.students.scopes.${value}`),
              }))}
            />

            <ChoiceToggle
              label={t("tools.pvp.statistics.students.roleLabel")}
              value={battleRole}
              onChange={setBattleRole}
              options={USAGE_ROLES.map((value) => ({
                value,
                label: t(`tools.pvp.statistics.students.roles.${value}`),
              }))}
            />
          </div>
        }
      >
        {stats[scope].students.size > 0 && (
          <div className="grid gap-x-8 gap-y-6 lg:grid-cols-2">
            <TypeShares
              title={t("tools.pvp.statistics.students.attackTypes")}
              shares={[
                ...attackTypes,
              ].map(([type, count]) => ({
                type: {
                  kind: "attackType",
                  type,
                },
                count,
              }))}
            />

            <TypeShares
              title={t("tools.pvp.statistics.students.armorTypes")}
              shares={[
                ...armorTypes,
              ].map(([type, count]) => ({
                type: {
                  kind: "defenseType",
                  type,
                },
                count,
              }))}
            />
          </div>
        )}
      </StatisticsSection>

      <StatisticsSection
        title={t("tools.pvp.statistics.students.usage")}
        description={
          <SortedHint sort={sort}>
            {t("tools.pvp.statistics.students.usageHint")}
          </SortedHint>
        }
        action={
          <div className="flex flex-wrap gap-2">
            <ChoiceToggle
              label={t("tools.pvp.statistics.students.classLabel")}
              value={combatClass}
              onChange={setCombatClass}
              options={COMBAT_CLASSES.map((value) => ({
                value,
                label: t(`tools.pvp.statistics.students.classes.${value}`),
              }))}
            />

            <SortSelect
              value={sort}
              options={RECORD_SORTS}
              onChange={setSort}
            />
          </div>
        }
      >
        {students.length === 0 ? (
          <EmptyNotice>{emptyMessage()}</EmptyNotice>
        ) : (
          <PagedItems
            key={`${scope}-${battleRole}-${combatClass}-${sort}`}
            items={students}
            pageSize={STUDENTS_PER_PAGE}
          >
            {(visible) => (
              <StudentUsageList
                students={visible}
                combatClass={combatClass}
                stats={stats}
                scope={scope}
                battleRole={battleRole}
                sort={sort}
                topRate={topRate}
              />
            )}
          </PagedItems>
        )}
      </StatisticsSection>
    </div>
  );
}
