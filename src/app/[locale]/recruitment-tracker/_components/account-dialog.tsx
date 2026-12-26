"use client";

import { useMutation, useQuery } from "convex/react";
import { Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import type { Account } from "@/app/[locale]/recruitment-tracker/_components/types";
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
  NumericInput,
  type NumericInputValue,
} from "@/components/ui/numeric-input";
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
import { HARD_PITY } from "@/lib/recruitment";
import {
  GAME_SERVER_NAMES,
  RECRUITMENT_GAME_SERVERS,
  type RecruitmentGameServer,
} from "@/lib/types";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

type AccountDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The account to edit. A new account is created when it is left out. */
  account?: Account;
};

export function AccountDialog({
  open,
  onOpenChange,
  account,
}: AccountDialogProps) {
  const t = useTranslations();

  const router = useRouter();

  const accounts = useQuery(
    api.recruitment.getOwnAccounts,
    open && !account ? {} : "skip",
  );

  const createAccount = useMutation(api.recruitment.createAccount);
  const updateAccount = useMutation(api.recruitment.updateAccount);
  const deleteAccount = useMutation(api.recruitment.deleteAccount);

  const [name, setName] = useState("");
  const [gameServer, setGameServer] = useState<RecruitmentGameServer>("JP");
  const [permanentCharge, setPermanentCharge] = useState<NumericInputValue>(0);
  const [limitedCharge, setLimitedCharge] = useState<NumericInputValue>(0);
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
    setPermanentCharge(account?.permanentCharge ?? 0);
    setLimitedCharge(account?.limitedCharge ?? 0);
    setPicked(null);
    setConfirmingDelete(false);
  }, [
    open,
  ]);

  const gameAccount = useNewRecordAccount({
    table: "recruitmentAccount",
    records: accounts,
    picked,
  });

  const hasOwnIdentity = account !== undefined && !account.gameAccountId;

  function hasValidIdentity() {
    if (!account) {
      return accounts !== undefined && gameAccount !== undefined;
    }

    return !hasOwnIdentity || name.trim() !== "";
  }

  const valid =
    hasValidIdentity() && permanentCharge !== "" && limitedCharge !== "";

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (!valid || saving) {
      return;
    }

    const charges = {
      permanentCharge,
      limitedCharge,
    };

    setSaving(true);

    try {
      if (account) {
        await updateAccount({
          accountId: account._id,
          ...charges,
          ...(hasOwnIdentity && {
            name: name.trim(),
            gameServer,
          }),
        });

        toast.success(t("tools.recruitment.toasts.accountUpdated"));

        track("recruitment_account_saved", {
          is_new: false,
          game_server: hasOwnIdentity ? gameServer : account.gameServer,
        });

        onOpenChange(false);
      } else if (gameAccount) {
        const accountId = await createAccount({
          ...charges,
          gameAccountId: gameAccount._id,
        });

        toast.success(t("tools.recruitment.toasts.accountCreated"));

        track("recruitment_account_saved", {
          is_new: true,
          game_server: gameAccount.gameServer,
        });

        onOpenChange(false);
        router.push(`/recruitment-tracker/${accountId}`);
      }
    } catch {
      toast.error(
        account
          ? t("tools.recruitment.toasts.accountUpdateFail")
          : t("tools.recruitment.toasts.accountCreateFail"),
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

      toast.success(t("tools.recruitment.toasts.accountDeleted"));
      track("recruitment_account_deleted");
      onOpenChange(false);
      router.push("/recruitment-tracker");
    } catch {
      toast.error(t("tools.recruitment.toasts.accountDeleteFail"));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {account
                ? t("tools.recruitment.editAccount")
                : t("tools.recruitment.newAccount")}
            </DialogTitle>

            <DialogDescription>
              {t("tools.recruitment.accountChargesHint")}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            {!account && (
              <GameAccountPicker
                className="sm:col-span-2"
                table="recruitmentAccount"
                records={accounts}
                value={gameAccount?._id}
                onChange={setPicked}
              />
            )}

            {account?.gameAccountId && (
              <LinkedAccountField
                className="sm:col-span-2"
                gameAccountId={account.gameAccountId}
              />
            )}

            {hasOwnIdentity && (
              <>
                <Field
                  className="sm:col-span-2"
                  label={t("tools.recruitment.accountName")}
                  htmlFor="recruitment-account-name"
                >
                  <Input
                    id="recruitment-account-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                </Field>

                <Field className="sm:col-span-2" label={t("common.gameServer")}>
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

            <Field
              label={t("tools.recruitment.permanentCharge")}
              htmlFor="recruitment-permanent-charge"
            >
              <NumericInput
                id="recruitment-permanent-charge"
                min={0}
                max={HARD_PITY}
                value={permanentCharge}
                onValueChange={setPermanentCharge}
              />
            </Field>

            <Field
              label={t("tools.recruitment.limitedCharge")}
              htmlFor="recruitment-limited-charge"
            >
              <NumericInput
                id="recruitment-limited-charge"
                min={0}
                max={HARD_PITY}
                value={limitedCharge}
                onValueChange={setLimitedCharge}
              />
            </Field>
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
                  : t("tools.recruitment.deleteAccount")}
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
                {t("common.cancel")}
              </Button>

              <Button type="submit" disabled={!valid || saving}>
                {account ? t("common.saveChanges") : t("common.create")}
              </Button>
            </div>
          </DialogFooter>

          {confirmingDelete && (
            <p className="text-sm text-destructive">
              {t("tools.recruitment.deleteAccountWarning")}
            </p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
