"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import {
  RecordGauge,
  RecordText,
  WinRate,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_components/record-gauge";
import { StatisticsSection } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/section";
import { StudentTile } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/team-icons";
import type { Keyed } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import type { UsageRole } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/students";
import { EmptyNotice } from "@/components/common/empty-state";
import { PagedItems } from "@/components/common/paged-items";
import { useStudents } from "@/hooks/use-students";

const ROWS_PER_PAGE = 6;

type BreakdownProps<Item> = {
  title: string;
  description?: string;
  entries: Keyed<Item>[];
  battleRole: UsageRole;
  renderLabel: (item: Item) => ReactNode;
};

type RecordRowProps = {
  record: Keyed<unknown>["record"];
  battleRole: UsageRole;
  children: ReactNode;
};

export function StudentLabel({ studentId }: { studentId: string }) {
  const { studentMap } = useStudents();

  return (
    <span className="flex min-w-0 items-center gap-3">
      <StudentTile studentId={studentId} className="h-8 w-9 sm:h-8 sm:w-9" />

      <span className="truncate">
        {studentMap[studentId]?.name ?? studentId}
      </span>
    </span>
  );
}

export function RecordRow({ record, battleRole, children }: RecordRowProps) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_2.75rem_4.5rem] items-center gap-3 py-1.5 text-sm @sm:grid-cols-[minmax(0,1fr)_minmax(4rem,7rem)_2.75rem_4.5rem]">
      <span className="min-w-0 pl-1">{children}</span>
      <RecordGauge
        record={record}
        battleRole={battleRole}
        className="hidden @sm:flex"
      />
      <WinRate record={record} className="text-right" />
      <RecordText record={record} className="text-right text-xs" />
    </li>
  );
}

export function Breakdown<Item>({
  title,
  description,
  entries,
  battleRole,
  renderLabel,
}: BreakdownProps<Item>) {
  const t = useTranslations();

  return (
    <StatisticsSection title={title} description={description}>
      {entries.length === 0 ? (
        <EmptyNotice>{t("tools.pvp.statistics.noData")}</EmptyNotice>
      ) : (
        <PagedItems items={entries} pageSize={ROWS_PER_PAGE}>
          {(visible) => (
            <ul className="@container divide-y border-y">
              {visible.map((entry) => (
                <RecordRow
                  key={entry.key}
                  record={entry.record}
                  battleRole={battleRole}
                >
                  {renderLabel(entry.item)}
                </RecordRow>
              ))}
            </ul>
          )}
        </PagedItems>
      )}
    </StatisticsSection>
  );
}
