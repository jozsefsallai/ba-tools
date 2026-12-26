"use client";

import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Field } from "@/components/common/form-fields";
import { NewGameAccountDialog } from "@/components/game-accounts/game-account-dialogs";
import { GameAccountIdentity } from "@/components/game-accounts/game-account-identity";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  type LinkableRecord,
  newRecordBlocker,
  useGameAccounts,
} from "@/hooks/use-game-accounts";
import type { RecordTable } from "@/lib/game-accounts/records";
import type { Id } from "~convex/dataModel";

const NEW_ACCOUNT = "new";

type GameAccountPickerProps = {
  table: RecordTable;
  records: LinkableRecord[] | undefined;
  value: Id<"gameAccount"> | undefined;
  onChange: (id: Id<"gameAccount">) => void;
  className?: string;
};

export function GameAccountPicker({
  table,
  records,
  value,
  onChange,
  className,
}: GameAccountPickerProps) {
  const t = useTranslations();

  const id = useId();

  const { accounts } = useGameAccounts();

  const [creating, setCreating] = useState(false);

  const allTaken =
    accounts !== undefined &&
    accounts.length > 0 &&
    accounts.every(
      (account) => newRecordBlocker(account, table, records) !== null,
    );

  function handleChange(next: string) {
    if (next === NEW_ACCOUNT) {
      setCreating(true);
    } else if (next) {
      onChange(next as Id<"gameAccount">);
    }
  }

  function control() {
    if (!accounts) {
      return <Skeleton className="h-13" />;
    }

    if (accounts.length === 0) {
      return (
        <Button
          id={id}
          type="button"
          variant="outline"
          className="justify-start"
          onClick={() => setCreating(true)}
        >
          <PlusIcon />
          {t("common.gameAccounts.newOption")}
        </Button>
      );
    }

    return (
      <Select value={value ?? ""} onValueChange={handleChange}>
        <SelectTrigger id={id} className="h-13 *:data-[slot=select-value]:flex">
          <SelectValue
            placeholder={t("common.gameAccounts.picker.placeholder")}
          />
        </SelectTrigger>

        <SelectContent>
          {accounts.map((account) => {
            const blocker = newRecordBlocker(account, table, records);

            return (
              <SelectItem
                key={account._id}
                value={account._id}
                disabled={blocker !== null}
                className="*:[span]:last:w-full"
              >
                <GameAccountIdentity account={account} />

                {blocker && (
                  <span className="ml-auto text-xs text-muted-foreground">
                    {t(`common.gameAccounts.move.blocked.${blocker}`)}
                  </span>
                )}
              </SelectItem>
            );
          })}

          <SelectSeparator />

          <SelectItem value={NEW_ACCOUNT}>
            {t("common.gameAccounts.newOption")}
          </SelectItem>
        </SelectContent>
      </Select>
    );
  }

  return (
    <Field
      label={t("common.gameAccounts.picker.label")}
      htmlFor={id}
      hint={allTaken ? t("common.gameAccounts.picker.allTaken") : undefined}
      className={className}
    >
      {control()}

      <NewGameAccountDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={onChange}
      />
    </Field>
  );
}
