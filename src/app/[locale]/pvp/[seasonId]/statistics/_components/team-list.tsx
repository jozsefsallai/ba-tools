"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useMemo, useState } from "react";
import { StatisticsSection } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/section";
import {
  SortedHint,
  SortSelect,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_components/sort-select";
import { TeamRow } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/team-row";
import {
  RECORD_SORTS,
  type RecordSort,
  sortByRecord,
  type TeamStats,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";
import { EmptyNotice } from "@/components/common/empty-state";
import { PagedItems } from "@/components/common/paged-items";
import type { PVPMatchType } from "@/lib/types";

const TEAMS_PER_PAGE = 5;

type TeamListProps = {
  title: string;
  description: string;
  teams: TeamStats[];
  battleRole: PVPMatchType;
  defaultSort?: RecordSort;
  renderAction?: (team: TeamStats) => ReactNode;
};

export function TeamList({
  title,
  description,
  teams,
  battleRole,
  defaultSort = "battles",
  renderAction,
}: TeamListProps) {
  const t = useTranslations();

  const [sort, setSort] = useState(defaultSort);

  const format = useStatsFormat();

  const sorted = useMemo(
    () => sortByRecord(teams, sort),
    [
      teams,
      sort,
    ],
  );

  return (
    <StatisticsSection
      title={title}
      description={<SortedHint sort={sort}>{description}</SortedHint>}
      action={
        <SortSelect value={sort} options={RECORD_SORTS} onChange={setSort} />
      }
    >
      {sorted.length === 0 ? (
        <EmptyNotice>{t("tools.pvp.statistics.teams.empty")}</EmptyNotice>
      ) : (
        <PagedItems key={sort} items={sorted} pageSize={TEAMS_PER_PAGE}>
          {(visible) => (
            <ul className="border-y">
              {visible.map((team) => (
                <TeamRow
                  key={team.key}
                  studentIds={team.studentIds}
                  record={team.record}
                  battleRole={battleRole}
                  note={t("tools.pvp.statistics.teams.lastUsed", {
                    date: format.day(team.lastUsedAt),
                  })}
                  action={renderAction?.(team)}
                />
              ))}
            </ul>
          )}
        </PagedItems>
      )}
    </StatisticsSection>
  );
}
