"use client";

import { useTranslations } from "next-intl";
import {
  GameAccountFormDialog,
  type GameAccountFormDialogProps,
} from "@/components/game-accounts/game-account-form-dialog";
import {
  type GameAccountFields,
  type RecordSummary,
  recordServer,
  rosterFriendCode,
  serverBlocker,
} from "@/lib/game-accounts/groups";
import { GAME_SERVERS } from "@/lib/types";

type NewAccountForRecordProps = Pick<
  GameAccountFormDialogProps,
  "onOpenChange" | "onSubmit" | "submitLabel"
> & {
  record: RecordSummary | null;
};

function fieldsOf(record: RecordSummary): GameAccountFields {
  return {
    name: record.table === "pvpSeason" ? "" : (record.name?.trim() ?? ""),
    gameServer: recordServer(record) ?? "JP",
    friendCode: rosterFriendCode(record),
    studentRepId: record.table === "roster" ? record.studentRepId : undefined,
  };
}

export function NewAccountForRecord({
  record,
  ...props
}: NewAccountForRecordProps) {
  const t = useTranslations();

  return (
    <GameAccountFormDialog
      {...props}
      open={record !== null}
      title={t("common.gameAccounts.new")}
      description={t("common.gameAccounts.form.createDescription")}
      initial={record ? fieldsOf(record) : undefined}
      servers={GAME_SERVERS.filter(
        (server) => !record || serverBlocker(record, server) === null,
      )}
      friendCodeLocked={
        record !== null && rosterFriendCode(record) !== undefined
      }
      friendCodeRequired={record?.table === "roster"}
    />
  );
}
