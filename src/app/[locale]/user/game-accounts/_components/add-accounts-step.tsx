"use client";

import { useMutation } from "convex/react";
import {
  CheckIcon,
  LoaderCircleIcon,
  PencilIcon,
  PlusIcon,
  XIcon,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { StepHeading } from "@/app/[locale]/user/game-accounts/_components/migration-steps";
import { BottomBar } from "@/components/common/bottom-bar";
import {
  EditGameAccountDialog,
  NewGameAccountDialog,
} from "@/components/game-accounts/game-account-dialogs";
import { gameAccountDetail } from "@/components/game-accounts/game-account-identity";
import { GameAccountTile } from "@/components/game-accounts/game-account-tile";
import { Button } from "@/components/ui/button";
import { useCreateGameAccount } from "@/hooks/use-create-game-account";
import { track } from "@/lib/analytics/posthog.client";
import {
  type AccountGroup,
  type GameAccountFields,
  type GameAccountOverview,
  groupFields,
} from "@/lib/game-accounts/groups";
import { RECORD_TABLES } from "@/lib/game-accounts/records";
import { suggestNewAccounts } from "@/lib/game-accounts/suggest";
import { cn } from "@/lib/utils";
import { api } from "~convex/api";

type AddAccountsStepProps = {
  overview: GameAccountOverview;
  fallbackName: string;
  adding: AccountGroup["key"][];
  focusHeading: boolean;
  onAddingChange: (keys: AccountGroup["key"][]) => void;
  onContinue: () => void;
};

type AccountRowProps = {
  account: GameAccountFields;
  detail?: ReactNode;
  suggested?: boolean;
  children: ReactNode;
};

type AddedAccountProps = {
  account: GameAccountOverview["accounts"][number];
};

function AccountRow({
  account,
  detail,
  suggested = false,
  children,
}: AccountRowProps) {
  return (
    <li className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 py-3 pr-3 pl-5">
      <GameAccountTile
        account={account}
        className={cn("size-10", suggested && "opacity-70")}
      />

      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{account.name}</p>

        <p className="text-sm text-muted-foreground">
          {gameAccountDetail(account)}
        </p>

        {detail && <p className="text-sm text-muted-foreground">{detail}</p>}
      </div>

      <div className="flex shrink-0 items-center gap-1">{children}</div>
    </li>
  );
}

function AddedAccount({ account }: AddedAccountProps) {
  const t = useTranslations();

  const deleteAccount = useMutation(api.gameAccounts.destroy);

  const [editing, setEditing] = useState(false);

  async function handleRemove() {
    try {
      await deleteAccount({
        id: account._id,
      });

      track("game_account_deleted", {
        record_count: 0,
      });
    } catch (error) {
      console.error(error);
      toast.error(t("common.gameAccounts.card.deleteFailed"));
    }
  }

  return (
    <AccountRow account={account}>
      <span className="flex items-center gap-1.5 px-2 text-sm text-muted-foreground max-sm:sr-only">
        <CheckIcon aria-hidden className="size-4" />
        {t("common.gameAccounts.migrate.accounts.added")}
      </span>

      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t("common.gameAccounts.card.editName", {
          name: account.name,
        })}
        onClick={() => setEditing(true)}
      >
        <PencilIcon />
      </Button>

      {account.records.length === 0 && (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("common.gameAccounts.migrate.accounts.remove", {
            name: account.name,
          })}
          onClick={handleRemove}
        >
          <XIcon />
        </Button>
      )}

      <EditGameAccountDialog
        account={account}
        open={editing}
        onOpenChange={setEditing}
      />
    </AccountRow>
  );
}

export function AddAccountsStep({
  overview,
  fallbackName,
  adding,
  focusHeading,
  onAddingChange,
  onContinue,
}: AddAccountsStepProps) {
  const t = useTranslations();

  const format = useFormatter();

  const createAccount = useCreateGameAccount();

  const [creating, setCreating] = useState(false);

  const { accounts } = overview;
  const suggestions = suggestNewAccounts(overview, fallbackName);

  const giftsOnly = overview.legacyRecords.every(
    ({ table }) => table === "giftInventory",
  );

  async function addSuggestions(groups: AccountGroup[]) {
    onAddingChange(groups.map(({ key }) => key));

    for (const group of groups) {
      if (!(await createAccount(groupFields(group)))) {
        break;
      }
    }

    onAddingChange([]);
  }

  function stepDescription() {
    if (suggestions.length > 0) {
      return t("common.gameAccounts.migrate.accounts.suggested");
    }

    return giftsOnly
      ? t("common.gameAccounts.migrate.accounts.giftsOnly")
      : t("common.gameAccounts.migrate.accounts.description");
  }

  function foundIn({ added }: AccountGroup) {
    const tables = RECORD_TABLES.filter((table) =>
      added.some((record) => record.table === table),
    );

    return format.list(
      tables.map((table) => t(`common.gameAccounts.records.${table}`)),
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <StepHeading
          title={t("common.gameAccounts.migrate.steps.accounts")}
          description={stepDescription()}
          focusOnMount={focusHeading}
        />

        {suggestions.length > 1 && (
          <Button
            variant="outline"
            disabled={adding.length > 0}
            onClick={() => void addSuggestions(suggestions)}
          >
            {t("common.gameAccounts.migrate.accounts.addAll", {
              count: suggestions.length,
            })}
          </Button>
        )}
      </div>

      <ul className="divide-y rounded-md border">
        {accounts.map((account) => (
          <AddedAccount key={account._id} account={account} />
        ))}

        {suggestions.map((group) => {
          const fields = groupFields(group);

          return (
            <AccountRow
              key={group.key}
              account={fields}
              suggested
              detail={t("common.gameAccounts.migrate.accounts.foundIn", {
                kinds: foundIn(group),
              })}
            >
              <Button
                size="sm"
                disabled={adding.length > 0}
                aria-label={t("common.gameAccounts.migrate.accounts.addName", {
                  name: fields.name,
                })}
                onClick={() =>
                  void addSuggestions([
                    group,
                  ])
                }
              >
                {adding.includes(group.key) ? (
                  <LoaderCircleIcon className="animate-spin motion-reduce:animate-none" />
                ) : (
                  <PlusIcon />
                )}

                {t("common.gameAccounts.migrate.accounts.add")}
              </Button>
            </AccountRow>
          );
        })}

        <li className="p-2">
          <Button
            variant="ghost"
            className="w-full justify-start"
            onClick={() => setCreating(true)}
          >
            <PlusIcon />
            {accounts.length + suggestions.length > 0
              ? t("common.gameAccounts.migrate.accounts.other")
              : t("common.gameAccounts.newOption")}
          </Button>
        </li>
      </ul>

      <BottomBar
        actions={
          <Button
            disabled={accounts.length === 0 || adding.length > 0}
            onClick={onContinue}
          >
            {t("common.gameAccounts.migrate.accounts.continue")}
          </Button>
        }
      >
        {t("common.gameAccounts.migrate.accounts.summary", {
          count: accounts.length,
        })}
      </BottomBar>

      <NewGameAccountDialog open={creating} onOpenChange={setCreating} />
    </div>
  );
}
