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
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import type { useGiftInventoryTarget } from "@/hooks/use-gift-inventory-target";

const NEW_ACCOUNT = "new";

type GiftInventoryPickerProps = {
  target: ReturnType<typeof useGiftInventoryTarget>;
  onChange: (id: string) => void;
};

export function GiftInventoryPicker({
  target,
  onChange,
}: GiftInventoryPickerProps) {
  const t = useTranslations();

  const id = useId();

  const [creating, setCreating] = useState(false);

  const { isLoading, accounts, legacyInventories, account, inventory } = target;

  function handleChange(next: string) {
    if (next === NEW_ACCOUNT) {
      setCreating(true);
    } else if (next) {
      onChange(next);
    }
  }

  function control() {
    if (isLoading) {
      return <Skeleton className="h-13" />;
    }

    if (accounts.length === 0 && legacyInventories.length === 0) {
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
      <Select
        value={account?._id ?? inventory?._id ?? ""}
        onValueChange={handleChange}
      >
        <SelectTrigger
          id={id}
          className="h-13 w-full *:data-[slot=select-value]:flex"
        >
          <SelectValue
            placeholder={t("common.gameAccounts.picker.placeholder")}
          />
        </SelectTrigger>

        <SelectContent>
          {accounts.map((option) => (
            <SelectItem key={option._id} value={option._id}>
              <GameAccountIdentity account={option} />
            </SelectItem>
          ))}

          {accounts.length > 0 && legacyInventories.length > 0 && (
            <SelectSeparator />
          )}

          {legacyInventories.length > 0 && (
            <SelectGroup>
              <SelectLabel className="text-xs font-normal text-muted-foreground">
                {t("common.gameAccounts.unsorted.title")}
              </SelectLabel>

              {legacyInventories.map(({ _id, name }) => (
                <SelectItem key={_id} value={_id}>
                  {name ?? t("tools.bond.inventory.select.unnamed")}
                </SelectItem>
              ))}
            </SelectGroup>
          )}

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
      label={t("tools.inventoryScanner.bond.saveTo")}
      htmlFor={id}
      hint={
        account && !inventory
          ? t("tools.inventoryScanner.bond.createsInventory")
          : undefined
      }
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
