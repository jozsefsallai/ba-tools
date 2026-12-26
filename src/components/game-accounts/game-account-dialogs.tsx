"use client";

import { useMutation } from "convex/react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { GameAccountFormDialog } from "@/components/game-accounts/game-account-form-dialog";
import { useCreateGameAccount } from "@/hooks/use-create-game-account";
import { track } from "@/lib/analytics/posthog.client";
import { revalidateRosterPublicCache } from "@/lib/cache";
import { useQueryWithStatus } from "@/lib/convex";
import { getErrorMessage } from "@/lib/convex-error";
import type { GameAccountFields } from "@/lib/game-accounts/groups";
import { api } from "~convex/api";
import type { Doc, Id } from "~convex/dataModel";

type NewGameAccountDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (id: Id<"gameAccount">) => void;
};

type EditGameAccountDialogProps = {
  account: GameAccountFields & Pick<Doc<"gameAccount">, "_id">;
  friendCodeRequired?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function NewGameAccountDialog({
  open,
  onOpenChange,
  onCreated,
}: NewGameAccountDialogProps) {
  const t = useTranslations();

  const createAccount = useCreateGameAccount();

  async function handleSubmit(fields: GameAccountFields) {
    const id = await createAccount(fields);

    if (!id) {
      return false;
    }

    toast.success(t("common.gameAccounts.form.created"));
    onCreated?.(id);

    return true;
  }

  return (
    <GameAccountFormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("common.gameAccounts.new")}
      description={t("common.gameAccounts.form.createDescription")}
      submitLabel={t("common.create")}
      onSubmit={handleSubmit}
    />
  );
}

export function EditGameAccountDialog({
  account,
  friendCodeRequired = false,
  open,
  onOpenChange,
}: EditGameAccountDialogProps) {
  const t = useTranslations();

  const details = useQueryWithStatus(
    api.gameAccounts.getById,
    open
      ? {
          id: account._id,
        }
      : "skip",
  );

  const updateAccount = useMutation(api.gameAccounts.update);

  const hasRoster = details.data?.records.some(
    ({ table }) => table === "roster",
  );

  async function handleSubmit({
    name,
    gameServer,
    friendCode,
    studentRepId,
  }: GameAccountFields) {
    try {
      await updateAccount({
        id: account._id,
        name,
        gameServer,
        friendCode: friendCode ?? null,
        studentRepId: studentRepId ?? null,
      });

      if (friendCode) {
        await revalidateRosterPublicCache(
          gameServer,
          friendCode,
          account.friendCode
            ? {
                gameServer: account.gameServer,
                friendCode: account.friendCode,
              }
            : undefined,
        );
      }

      track("game_account_saved", {
        is_new: false,
        game_server: gameServer,
      });

      toast.success(t("common.gameAccounts.form.saved"));

      return true;
    } catch (error) {
      console.error(error);

      toast.error(t("common.gameAccounts.form.saveFailed"), {
        description: getErrorMessage(error),
      });

      return false;
    }
  }

  return (
    <GameAccountFormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("common.gameAccounts.edit")}
      description={t("common.gameAccounts.form.editDescription")}
      submitLabel={t("common.saveChanges")}
      initial={account}
      friendCodeRequired={friendCodeRequired || hasRoster}
      onSubmit={handleSubmit}
    />
  );
}
