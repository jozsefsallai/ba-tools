"use client";

import { useMutation, useQuery } from "convex/react";
import { Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { Field } from "@/components/common/form-fields";
import { GameAccountPicker } from "@/components/game-accounts/game-account-picker";
import { LinkedAccountField } from "@/components/game-accounts/linked-account-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useNewRecordAccount } from "@/hooks/use-game-accounts";
import { useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics/posthog.client";
import {
  GAME_SERVER_NAMES,
  RECRUITMENT_GAME_SERVERS,
  type RecruitmentGameServer,
} from "@/lib/types";
import { api } from "~convex/api";
import type { Doc, Id } from "~convex/dataModel";

type AccountDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account?: Doc<"cafeAccount">;
};

export function AccountDialog({
  open,
  onOpenChange,
  account,
}: AccountDialogProps) {
  const t = useTranslations();

  const router = useRouter();

  const accounts = useQuery(
    api.cafeVisits.getOwnAccounts,
    open && !account ? {} : "skip",
  );

  const createAccount = useMutation(api.cafeVisits.createAccount);
  const updateAccount = useMutation(api.cafeVisits.updateAccount);
  const deleteAccount = useMutation(api.cafeVisits.deleteAccount);

  const [name, setName] = useState("");
  const [gameServer, setGameServer] = useState<RecruitmentGameServer>("JP");
  const [picked, setPicked] = useState<Id<"gameAccount"> | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // Reset only when the dialog opens, not on every live account update.
  useEffect(() => {
    if (!open) {
      return;
    }

    setName(account?.name ?? "");
    setGameServer((account?.gameServer as RecruitmentGameServer) ?? "JP");
    setPicked(null);
    setConfirmingDelete(false);
  }, [
    open,
  ]);

  const gameAccount = useNewRecordAccount({
    table: "cafeAccount",
    records: accounts,
    picked,
  });

  const hasOwnIdentity = account !== undefined && !account.gameAccountId;

  function isValid() {
    if (!account) {
      return accounts !== undefined && gameAccount !== undefined;
    }

    return !hasOwnIdentity || name.trim() !== "";
  }

  const valid = isValid();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (!valid || saving) {
      return;
    }

    setSaving(true);

    try {
      if (account) {
        await updateAccount({
          accountId: account._id,
          name: name.trim(),
          gameServer,
        });

        toast.success(t("tools.cafeVisitTracker.toasts.accountUpdated"));

        track("cafe_account_saved", {
          is_new: false,
          game_server: gameServer,
        });

        onOpenChange(false);
      } else if (gameAccount) {
        const accountId = await createAccount({
          gameAccountId: gameAccount._id,
        });

        toast.success(t("tools.cafeVisitTracker.toasts.accountCreated"));

        track("cafe_account_saved", {
          is_new: true,
          game_server: gameAccount.gameServer,
        });

        onOpenChange(false);
        router.push(`/cafe-visit-tracker/${accountId}`);
      }
    } catch {
      toast.error(
        account
          ? t("tools.cafeVisitTracker.toasts.accountUpdateFail")
          : t("tools.cafeVisitTracker.toasts.accountCreateFail"),
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!account) {
      return;
    }

    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }

    try {
      await deleteAccount({
        accountId: account._id,
      });

      toast.success(t("tools.cafeVisitTracker.toasts.accountDeleted"));
      track("cafe_account_deleted");
      onOpenChange(false);
      router.push("/cafe-visit-tracker");
    } catch {
      toast.error(t("tools.cafeVisitTracker.toasts.accountDeleteFail"));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {account
                ? t("tools.cafeVisitTracker.editAccount")
                : t("tools.cafeVisitTracker.newAccount")}
            </DialogTitle>

            <DialogDescription>
              {t("tools.cafeVisitTracker.accountHint")}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            {!account && (
              <GameAccountPicker
                table="cafeAccount"
                records={accounts}
                value={gameAccount?._id}
                onChange={setPicked}
              />
            )}

            {account?.gameAccountId && (
              <LinkedAccountField gameAccountId={account.gameAccountId} />
            )}

            {hasOwnIdentity && (
              <>
                <Field
                  label={t("tools.cafeVisitTracker.accountName")}
                  htmlFor="cafe-account-name"
                >
                  <Input
                    id="cafe-account-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                </Field>

                <Field label={t("common.gameServer")}>
                  <Select
                    value={gameServer}
                    onValueChange={(value) =>
                      setGameServer(value as RecruitmentGameServer)
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>

                    <SelectContent>
                      {RECRUITMENT_GAME_SERVERS.map((server) => (
                        <SelectItem key={server} value={server}>
                          {GAME_SERVER_NAMES[server]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </>
            )}
          </div>

          <DialogFooter className="sm:justify-between">
            {account ? (
              <Button
                type="button"
                variant={confirmingDelete ? "destructive" : "ghost"}
                className={
                  confirmingDelete ? undefined : "text-destructive sm:-ml-3"
                }
                onClick={handleDelete}
              >
                <Trash2Icon />

                {confirmingDelete
                  ? t("common.clickAgainToConfirm")
                  : t("tools.cafeVisitTracker.deleteAccount")}
              </Button>
            ) : (
              <span />
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                {account?.gameAccountId
                  ? t("common.close")
                  : t("common.cancel")}
              </Button>

              {!account?.gameAccountId && (
                <Button type="submit" disabled={!valid || saving}>
                  {account ? t("common.saveChanges") : t("common.create")}
                </Button>
              )}
            </div>
          </DialogFooter>

          {confirmingDelete && (
            <p className="text-sm text-destructive">
              {t("tools.cafeVisitTracker.deleteAccountWarning")}
            </p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
