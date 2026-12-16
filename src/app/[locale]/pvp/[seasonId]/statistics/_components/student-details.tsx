import { useTranslations } from "next-intl";
import { useMemo } from "react";
import {
  RecordRow,
  StudentLabel,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_components/breakdown";
import {
  RecordText,
  WinRate,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_components/record-gauge";
import { useStatistics } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/statistics-provider";
import {
  battleCount,
  type Keyed,
  sortByRecord,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import {
  type StudentUsage,
  studentScenarios,
  type TeamSide,
  type UsageRole,
  type UsageScope,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/students";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";

const LISTED_STUDENTS = 5;

const MIN_MATCHUP_BATTLES = 2;

const ROLES = [
  "attack",
  "defense",
] as const;

type ScopeUsage = {
  scope: UsageScope;
  rate: number | null;
};

type StudentDetailsProps = {
  usage: StudentUsage;
  scope: UsageScope;
  battleRole: UsageRole;
  comparisons: ScopeUsage[];
};

type MatchupsProps = {
  studentId: string;
  side: TeamSide;
  battleRole: UsageRole;
};

type StudentRecordsProps = {
  title: string;
  entries: Keyed<string>[];
};

function StudentRecords({ title, entries }: StudentRecordsProps) {
  const t = useTranslations();

  return (
    <div className="min-w-0">
      <h4 className="mb-1 text-sm font-medium">{title}</h4>

      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("tools.pvp.statistics.noData")}
        </p>
      ) : (
        <ul>
          {entries.map((entry) => (
            <li
              key={entry.key}
              className="flex items-center gap-3 py-1 pl-1 text-sm"
            >
              <span className="min-w-0 flex-1">
                <StudentLabel studentId={entry.item} />
              </span>

              <WinRate record={entry.record} />

              <RecordText
                record={entry.record}
                className="min-w-16 text-right text-xs"
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Matchups({ studentId, side, battleRole }: MatchupsProps) {
  const t = useTranslations();

  const { matches } = useStatistics();

  const { partners, best, worst } = useMemo(() => {
    const scenarios = studentScenarios(matches, side, studentId, battleRole);

    const opponents = scenarios.opponents.filter(
      ({ record }) => battleCount(record) >= MIN_MATCHUP_BATTLES,
    );

    return {
      partners: sortByRecord(scenarios.partners, "battles").slice(
        0,
        LISTED_STUDENTS,
      ),
      best: sortByRecord(
        opponents.filter(({ record }) => record.wins > record.losses),
        "best",
      ).slice(0, LISTED_STUDENTS),
      worst: sortByRecord(
        opponents.filter(({ record }) => record.losses >= record.wins),
        "worst",
      ).slice(0, LISTED_STUDENTS),
    };
  }, [
    matches,
    side,
    studentId,
    battleRole,
  ]);

  return (
    <div className="grid gap-x-8 gap-y-5 @4xl:grid-cols-3">
      <StudentRecords
        title={t("tools.pvp.statistics.students.partners")}
        entries={partners}
      />

      <StudentRecords
        title={t("tools.pvp.statistics.students.bestAgainst")}
        entries={best}
      />

      <StudentRecords
        title={t("tools.pvp.statistics.students.worstAgainst")}
        entries={worst}
      />
    </div>
  );
}

export function StudentDetails({
  usage,
  scope,
  battleRole,
  comparisons,
}: StudentDetailsProps) {
  const t = useTranslations();

  const format = useStatsFormat();

  return (
    <div className="flex flex-col gap-5 px-1 pt-2 pb-5">
      <ul className="@container max-w-xl">
        {ROLES.map((key) => (
          <RecordRow key={key} record={usage[key].record} battleRole={key}>
            {t(`tools.pvp.statistics.students.in.${key}`)}
          </RecordRow>
        ))}
      </ul>

      <p className="text-sm text-muted-foreground @4xl:hidden">
        {format.list(
          comparisons.map(({ scope: other, rate }) =>
            t("tools.pvp.statistics.students.comparison", {
              scope: t(`tools.pvp.statistics.students.usedBy.${other}`),
              rate: format.percent(rate),
            }),
          ),
        )}
      </p>

      {scope !== "everyone" && (
        <Matchups
          studentId={usage.studentId}
          side={scope}
          battleRole={battleRole}
        />
      )}
    </div>
  );
}
