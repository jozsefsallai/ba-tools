import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useMemo, useState } from "react";
import { FindCounters } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/find-counters";
import { useStatistics } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/statistics-provider";
import { StudentTile } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/team-icons";
import { TeamRow } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/team-row";
import {
  defenseOwners,
  ownHiddenTeamsReport,
  type VisibleDefense,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/hidden-teams";
import {
  battleCount,
  teamKey,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import { usePublicHiddenTeams } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-public-hidden-teams";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";
import { ChoiceToggle } from "@/components/common/choice-toggle";
import { EmptyNotice } from "@/components/common/empty-state";
import { PagedItems } from "@/components/common/paged-items";
import type { HiddenTeamsReport } from "~convex-lib/pvpHiddenTeams";

const SCOPES = [
  "own",
  "everyone",
] as const;

const HIDDEN_STUDENTS = 8;
const TEAMS_PER_PAGE = 5;
const NAMED_OWNERS = 3;

const NO_OWNERS: Owners = new Map();

type Scope = (typeof SCOPES)[number];

type Owners = Map<string, Set<string>>;

type ReportProps = {
  report: HiddenTeamsReport;
  owners: Owners;
};

type ReportPartProps = {
  title: string;
  description: string;
  children: ReactNode;
};

function ReportPart({ title, description, children }: ReportPartProps) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div>
        <h3 className="font-medium">{title}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>

      {children}
    </div>
  );
}

function OwnerNames({ names }: { names: Set<string> }) {
  const t = useTranslations();

  const formatter = useFormatter();

  const listed = [
    ...names,
  ].slice(0, NAMED_OWNERS);

  const others = names.size - listed.length;

  return t("tools.pvp.statistics.hiddenTeams.usedBy", {
    names: formatter.list(
      others > 0
        ? [
            ...listed,
            t("tools.pvp.statistics.hiddenTeams.others", {
              count: others,
            }),
          ]
        : listed,
    ),
  });
}

function Report({ report, owners }: ReportProps) {
  const t = useTranslations();

  const format = useStatsFormat();

  const battles = battleCount(report.record);

  return (
    <>
      <ReportPart
        title={t("tools.pvp.statistics.hiddenTeams.hidden")}
        description={t("tools.pvp.statistics.hiddenTeams.hiddenHint")}
      >
        <ul className="flex flex-wrap gap-x-3 gap-y-3 px-1">
          {report.hiddenStudents.slice(0, HIDDEN_STUDENTS).map((hidden) => (
            <li
              key={hidden.studentId}
              className="flex flex-col items-center gap-1 text-sm tabular-nums"
            >
              <StudentTile studentId={hidden.studentId} />
              {format.percent(hidden.battles / battles)}
            </li>
          ))}
        </ul>
      </ReportPart>

      <ReportPart
        title={t("tools.pvp.statistics.hiddenTeams.defenses")}
        description={
          report.defenses.length < report.defenseCount
            ? t("tools.pvp.statistics.hiddenTeams.commonDefensesHint", {
                count: report.defenses.length,
                total: report.defenseCount,
              })
            : t("tools.pvp.statistics.hiddenTeams.defensesHint", {
                count: report.defenseCount,
              })
        }
      >
        <PagedItems items={report.defenses} pageSize={TEAMS_PER_PAGE}>
          {(visible) => (
            <ul className="border-y">
              {visible.map(({ studentIds, record }) => {
                const key = teamKey(studentIds);
                const names = owners.get(key);

                return (
                  <TeamRow
                    key={key}
                    studentIds={studentIds}
                    record={record}
                    battleRole="attack"
                    note={t("tools.pvp.statistics.hiddenTeams.share", {
                      share: format.percent(battleCount(record) / battles),
                    })}
                    caption={names && <OwnerNames names={names} />}
                    action={<FindCounters studentIds={studentIds} />}
                  />
                );
              })}
            </ul>
          )}
        </PagedItems>
      </ReportPart>

      <ReportPart
        title={t("tools.pvp.statistics.hiddenTeams.attacks")}
        description={t("tools.pvp.statistics.hiddenTeams.attacksHint")}
      >
        {report.attacks.length === 0 ? (
          <EmptyNotice>
            {t("tools.pvp.statistics.hiddenTeams.noAttacks")}
          </EmptyNotice>
        ) : (
          <PagedItems items={report.attacks} pageSize={TEAMS_PER_PAGE}>
            {(visible) => (
              <ul className="border-y">
                {visible.map(({ studentIds, record, defenses }) => (
                  <TeamRow
                    key={teamKey(studentIds)}
                    studentIds={studentIds}
                    record={record}
                    battleRole="attack"
                    note={t("tools.pvp.statistics.hiddenTeams.facedTeams", {
                      count: defenses,
                    })}
                  />
                ))}
              </ul>
            )}
          </PagedItems>
        )}
      </ReportPart>
    </>
  );
}

export function DefenseReport({ defense }: { defense: VisibleDefense }) {
  const t = useTranslations();

  const {
    season: { seasonNumber },
  } = useStatistics();

  const [scope, setScope] = useState<Scope>(
    defense.matches.length > 0 || !seasonNumber ? "own" : "everyone",
  );

  const own = useMemo(
    () => ({
      report: ownHiddenTeamsReport(defense.matches),
      owners: defenseOwners(defense.matches),
    }),
    [
      defense,
    ],
  );

  const everyone = usePublicHiddenTeams({
    students: defense.students,
    seasonNumber,
    enabled: scope === "everyone",
  });

  const report = scope === "own" ? own.report : everyone.report;

  function renderReport() {
    if (!report) {
      return (
        <EmptyNotice>
          {t(
            everyone.failed
              ? "tools.pvp.statistics.hiddenTeams.failed"
              : "tools.pvp.statistics.hiddenTeams.loading",
          )}
        </EmptyNotice>
      );
    }

    if (battleCount(report.record) === 0) {
      return (
        <EmptyNotice>
          {t(`tools.pvp.statistics.hiddenTeams.empty.${scope}`)}
        </EmptyNotice>
      );
    }

    return (
      <Report
        key={scope}
        report={report}
        owners={scope === "own" ? own.owners : NO_OWNERS}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6 px-1 pt-2 pb-8">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {seasonNumber && (
          <ChoiceToggle
            label={t("tools.pvp.statistics.hiddenTeams.scopeLabel")}
            value={scope}
            onChange={setScope}
            options={SCOPES.map((value) => ({
              value,
              label: t(`tools.pvp.statistics.hiddenTeams.scopes.${value}`),
            }))}
          />
        )}

        {report && (
          <p className="text-sm text-muted-foreground">
            {t(`tools.pvp.statistics.hiddenTeams.battles.${scope}`, {
              count: battleCount(report.record),
            })}
          </p>
        )}

        {scope === "everyone" && everyone.report?.truncated && (
          <p className="text-sm text-muted-foreground">
            {t("tools.pvp.statistics.hiddenTeams.truncated")}
          </p>
        )}
      </div>

      {renderReport()}
    </div>
  );
}
