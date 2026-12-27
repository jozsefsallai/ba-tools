"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import { Field } from "@/components/common/form-fields";
import { GameAccountIdentity } from "@/components/game-accounts/game-account-identity";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import type { usePvpOwnedStudents } from "@/hooks/use-pvp-owned-students";
import { Link } from "@/i18n/navigation";
import type { Id } from "~convex/dataModel";

const NO_ACCOUNT = "none";

type PVPOwnedStudentsSelectProps = {
  filter: ReturnType<typeof usePvpOwnedStudents>;
};

export function PVPOwnedStudentsSelect({
  filter,
}: PVPOwnedStudentsSelectProps) {
  const t = useTranslations();

  const id = useId();

  const { isAuthenticated, accounts, rosters, failed } = filter;

  if (!isAuthenticated || failed) {
    return null;
  }

  function handleChange(value: string) {
    filter.setAccountId(
      value === NO_ACCOUNT ? null : (value as Id<"gameAccount">),
    );
  }

  function control() {
    if (!accounts || !rosters) {
      return <Skeleton className="h-13" />;
    }

    if (accounts.length === 0) {
      return (
        <Button id={id} variant="outline" className="w-fit" asChild>
          <Link href="/user/game-accounts">
            {t("common.gameAccounts.empty.add")}
          </Link>
        </Button>
      );
    }

    return (
      <Select
        value={filter.accountId ?? NO_ACCOUNT}
        onValueChange={handleChange}
      >
        <SelectTrigger
          id={id}
          className="h-13 w-full *:data-[slot=select-value]:flex"
        >
          <SelectValue />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value={NO_ACCOUNT}>
            {t("tools.pvp.stats.excludeUnownedNone")}
          </SelectItem>

          {accounts.map((account) => {
            const hasStudents = rosters.some(
              ({ gameAccountId }) => gameAccountId === account._id,
            );

            return (
              <SelectItem
                key={account._id}
                value={account._id}
                disabled={!hasStudents}
                className="*:[span]:last:w-full"
              >
                <GameAccountIdentity account={account} />

                {!hasStudents && (
                  <span className="ml-auto text-xs text-muted-foreground">
                    {t("tools.pvp.stats.excludeUnownedNoRoster")}
                  </span>
                )}
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
    );
  }

  return (
    <Field
      label={t("tools.pvp.stats.excludeUnowned")}
      htmlFor={id}
      hint={t("tools.pvp.stats.excludeUnownedHint")}
      className="mt-6 max-w-md"
    >
      {control()}
    </Field>
  );
}
