"use client";

import { useDraggable } from "@dnd-kit/core";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { ConnectionPort } from "@/app/[locale]/user/game-accounts/_components/connection-lines";
import {
  RECORD_ICONS,
  recordDetail,
} from "@/app/[locale]/user/game-accounts/_components/record-row";
import { type RecordSummary, recordServer } from "@/lib/game-accounts/groups";
import { GAME_SERVER_NAMES } from "@/lib/types";
import { cn } from "@/lib/utils";

type ConnectRecordProps = {
  record: RecordSummary;
  connected: boolean;
  mismatched: boolean;
  menu: ReactNode;
  onActiveChange: (active: boolean) => void;
};

function RecordText({ record }: { record: RecordSummary }) {
  const t = useTranslations();

  const gameServer = recordServer(record);

  return (
    <span className="flex min-w-0 flex-1 flex-col leading-tight">
      <span className="truncate text-sm font-medium">
        {record.name?.trim() || t("common.gameAccounts.records.unnamed")}
      </span>

      <span className="truncate text-xs text-muted-foreground">
        {[
          t(`common.gameAccounts.records.${record.table}`),
          gameServer && GAME_SERVER_NAMES[gameServer],
          recordDetail(t, record),
        ]
          .filter(Boolean)
          .join(" / ")}
      </span>
    </span>
  );
}

export function DraggedRecord({ record }: { record: RecordSummary }) {
  const Icon = RECORD_ICONS[record.table];

  return (
    <div className="flex w-max max-w-72 items-center gap-3 rounded-md border border-primary bg-background py-2 pr-4 pl-3 shadow-lg">
      <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <RecordText record={record} />
    </div>
  );
}

/** Dragging is only for pointers. The menu does the same with a keyboard. */
export function ConnectRecord({
  record,
  connected,
  mismatched,
  menu,
  onActiveChange,
}: ConnectRecordProps) {
  const { listeners, setNodeRef, isDragging } = useDraggable({
    id: record.id,
  });

  const Icon = RECORD_ICONS[record.table];

  return (
    <li
      ref={setNodeRef}
      {...listeners}
      className={cn(
        "relative flex min-h-14 cursor-grab touch-manipulation items-center gap-3 rounded-md border bg-background py-1.5 pr-3 pl-3 transition-[border-color] duration-150 select-none hover:border-foreground/40",
        isDragging && "border-primary",
      )}
      onPointerEnter={() => onActiveChange(true)}
      onPointerLeave={() => onActiveChange(false)}
      onFocus={() => onActiveChange(true)}
      onBlur={() => onActiveChange(false)}
    >
      <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <RecordText record={record} />

      {menu}

      <ConnectionPort
        side="record"
        recordId={record.id}
        connected={connected || isDragging}
        mismatched={mismatched && !isDragging}
      />
    </li>
  );
}
