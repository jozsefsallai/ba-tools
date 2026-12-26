"use client";

import { PencilIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Field } from "@/components/common/form-fields";
import { EditGameAccountDialog } from "@/components/game-accounts/game-account-dialogs";
import { GameAccountIdentity } from "@/components/game-accounts/game-account-identity";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useGameAccounts } from "@/hooks/use-game-accounts";
import type { Id } from "~convex/dataModel";

type LinkedAccountFieldProps = {
  gameAccountId: Id<"gameAccount">;
  className?: string;
};

export function LinkedAccountField({
  gameAccountId,
  className,
}: LinkedAccountFieldProps) {
  const t = useTranslations();

  const { accounts } = useGameAccounts();

  const [editing, setEditing] = useState(false);

  const account = accounts?.find(({ _id }) => _id === gameAccountId);

  return (
    <Field label={t("common.gameAccounts.picker.label")} className={className}>
      {account ? (
        <div className="flex items-center justify-between gap-3 rounded-md border py-2 pr-2 pl-3 text-sm">
          <GameAccountIdentity account={account} />

          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={t("common.gameAccounts.edit")}
            onClick={() => setEditing(true)}
          >
            <PencilIcon />
            {t("common.gameAccounts.card.edit")}
          </Button>

          <EditGameAccountDialog
            account={account}
            open={editing}
            onOpenChange={setEditing}
          />
        </div>
      ) : (
        <Skeleton className="h-13" />
      )}
    </Field>
  );
}
