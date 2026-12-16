import type { ReactNode } from "react";
import {
  RecordGauge,
  RecordText,
  WinRate,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_components/record-gauge";
import { TeamIcons } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/team-icons";
import type {
  BattleRecord,
  SeasonMatch,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import type { PVPMatchType } from "@/lib/types";

type TeamRowProps = {
  studentIds: SeasonMatch["ownTeam"];
  record: BattleRecord;
  battleRole: PVPMatchType;
  note: ReactNode;
  caption?: ReactNode;
  action?: ReactNode;
};

export function TeamRow({
  studentIds,
  record,
  battleRole,
  note,
  caption,
  action,
}: TeamRowProps) {
  return (
    <li className="@container border-b py-3 last:border-b-0">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 @4xl:flex-nowrap">
        <TeamIcons studentIds={studentIds} />

        <div className="flex w-full flex-col gap-1.5 @2xl:order-last @4xl:order-none @4xl:w-auto @4xl:flex-1">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <WinRate record={record} className="text-base" />
            <RecordText record={record} />
          </div>

          <RecordGauge record={record} battleRole={battleRole} />

          {caption && (
            <p className="text-xs text-muted-foreground">{caption}</p>
          )}
        </div>

        <div className="flex w-full items-center justify-between gap-4 @2xl:ml-auto @2xl:w-auto">
          <span className="text-sm text-muted-foreground @2xl:w-32 @2xl:text-right">
            {note}
          </span>

          {action}
        </div>
      </div>
    </li>
  );
}
