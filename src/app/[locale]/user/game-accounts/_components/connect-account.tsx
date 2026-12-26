"use client";

import { useDroppable } from "@dnd-kit/core";
import { PencilIcon, TriangleAlertIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ConnectionPort } from "@/app/[locale]/user/game-accounts/_components/connection-lines";
import {
  RECORD_ICONS,
  recordDetail,
} from "@/app/[locale]/user/game-accounts/_components/record-row";
import { EditGameAccountDialog } from "@/components/game-accounts/game-account-dialogs";
import { gameAccountDetail } from "@/components/game-accounts/game-account-identity";
import { GameAccountTile } from "@/components/game-accounts/game-account-tile";
import { Button } from "@/components/ui/button";
import { connectBlocker } from "@/lib/game-accounts/connections";
import {
  type AccountGroup,
  changesServer,
  groupFields,
  needsFriendCode,
  type RecordSummary,
  recordServer,
} from "@/lib/game-accounts/groups";
import {
  isServerSupported,
  RECORD_TABLES,
  type RecordTable,
} from "@/lib/game-accounts/records";
import { GAME_SERVER_NAMES, type GameServer } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { Id } from "~convex/dataModel";

type ConnectAccountProps = {
  accountId: Id<"gameAccount">;
  group: AccountGroup;
  dragged: RecordSummary | null;
  onActiveChange: (recordId: string | null) => void;
  onDisconnect: (record: RecordSummary) => void;
};

type SlotProps = {
  table: RecordTable;
  gameServer: GameServer;
  record?: RecordSummary;
  editable: boolean;
  first: boolean;
  target: boolean;
  onActiveChange: (recordId: string | null) => void;
  onDisconnect: (record: RecordSummary) => void;
};

function Slot({
  table,
  gameServer,
  record,
  editable,
  first,
  target,
  onActiveChange,
  onDisconnect,
}: SlotProps) {
  const t = useTranslations();

  const Icon = RECORD_ICONS[table];
  const kind = t(`common.gameAccounts.records.${table}`);

  const name =
    record && (record.name?.trim() || t("common.gameAccounts.records.unnamed"));

  const previousServer =
    editable &&
    record &&
    changesServer(record, {
      gameServer,
    })
      ? recordServer(record)
      : undefined;

  function content() {
    if (!record) {
      return (
        <span className="text-muted-foreground">
          {target
            ? t("common.gameAccounts.migrate.connect.drop")
            : t("common.gameAccounts.migrate.connect.empty")}
        </span>
      );
    }

    // A saved record has the account's name, unless it's a PVP log
    return (
      <span className={cn("truncate", editable && "font-medium")}>
        {editable || table === "pvpSeason" ? name : recordDetail(t, record)}
      </span>
    );
  }

  return (
    <li
      className={cn(
        "relative flex min-h-10 items-center gap-3 py-1 pr-2 pl-4 text-sm transition-[background-color] duration-150",
        target && "bg-primary/10",
      )}
      onPointerEnter={() => editable && record && onActiveChange(record.id)}
      onPointerLeave={() => onActiveChange(null)}
    >
      <ConnectionPort
        side="account"
        recordId={editable ? record?.id : undefined}
        connected={editable && record !== undefined}
        mismatched={previousServer !== undefined}
      />

      <Icon
        aria-hidden
        className={cn(
          "size-4 shrink-0 text-muted-foreground",
          !first && "invisible",
        )}
      />

      <div className="grid min-w-0 flex-1 grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-x-3">
        <span className={cn(!first && "sr-only")}>{kind}</span>
        <span className="col-start-2 flex min-w-0">{content()}</span>

        {previousServer && (
          <span className="col-span-2 flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400">
            <TriangleAlertIcon aria-hidden className="size-3.5 shrink-0" />

            {t("common.gameAccounts.migrate.connect.serverChange", {
              from: GAME_SERVER_NAMES[previousServer],
              to: GAME_SERVER_NAMES[gameServer],
            })}
          </span>
        )}
      </div>

      {editable && record && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("common.gameAccounts.migrate.connect.disconnect", {
            kind,
            name: name ?? "",
          })}
          onClick={() => {
            onActiveChange(null);
            onDisconnect(record);
          }}
        >
          <XIcon />
        </Button>
      )}
    </li>
  );
}

export function ConnectAccount({
  accountId,
  group,
  dragged,
  onActiveChange,
  onDisconnect,
}: ConnectAccountProps) {
  const t = useTranslations();

  const [editing, setEditing] = useState(false);

  const blocker = dragged && connectBlocker(dragged, group);

  const { setNodeRef, isOver } = useDroppable({
    id: group.key,
    disabled: blocker !== null,
  });

  const fields = groupFields(group);
  const incomplete = needsFriendCode(group);
  const headingId = `connect-account-${group.key}`;

  function slots(table: RecordTable) {
    const saved = group.records.filter((record) => record.table === table);
    const added = group.added.filter((record) => record.table === table);

    const records = [
      ...saved,
      ...added,
    ];

    const target = blocker === null && dragged?.table === table;

    if (records.length === 0) {
      return (
        <Slot
          key={table}
          table={table}
          gameServer={group.gameServer}
          editable={false}
          first
          target={target}
          onActiveChange={onActiveChange}
          onDisconnect={onDisconnect}
        />
      );
    }

    return records.map((record, index) => (
      <Slot
        key={record.id}
        table={table}
        gameServer={group.gameServer}
        record={record}
        editable={index >= saved.length}
        first={index === 0}
        target={target}
        onActiveChange={onActiveChange}
        onDisconnect={onDisconnect}
      />
    ));
  }

  return (
    <li
      ref={setNodeRef}
      aria-labelledby={headingId}
      className={cn(
        "rounded-md border bg-background transition-[opacity,border-color] duration-150",
        isOver && "border-primary ring-1 ring-primary",
        blocker && "opacity-50",
      )}
    >
      <div className="flex items-center gap-3 py-3 pr-2 pl-4">
        <GameAccountTile account={fields} className="ml-1 size-9" />

        <div className="min-w-0 flex-1">
          <h4 id={headingId} className="truncate leading-tight font-semibold">
            {fields.name}
          </h4>

          <p className="truncate text-sm text-muted-foreground">
            {blocker
              ? t(`common.gameAccounts.move.blocked.${blocker}`)
              : gameAccountDetail(fields)}
          </p>
        </div>

        <Button
          type="button"
          variant={incomplete ? "default" : "ghost"}
          size={incomplete ? "sm" : "icon-sm"}
          aria-label={
            incomplete
              ? undefined
              : t("common.gameAccounts.card.editName", {
                  name: fields.name,
                })
          }
          onClick={() => setEditing(true)}
        >
          <PencilIcon />
          {incomplete && t("common.gameAccounts.migrate.addFriendCode")}
        </Button>
      </div>

      {incomplete && (
        <p className="px-4 pb-3 text-sm text-destructive dark:text-red-400">
          {t("common.gameAccounts.migrate.friendCodeMissing")}
        </p>
      )}

      <ul className="divide-y border-t">
        {RECORD_TABLES.filter((table) =>
          isServerSupported(table, group.gameServer),
        ).map(slots)}
      </ul>

      <EditGameAccountDialog
        account={{
          _id: accountId,
          name: group.name,
          gameServer: group.gameServer,
          friendCode: group.friendCode,
          studentRepId: group.studentRepId,
        }}
        friendCodeRequired={incomplete}
        open={editing}
        onOpenChange={setEditing}
      />
    </li>
  );
}
