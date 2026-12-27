"use client";

import { useConvexAuth } from "convex/react";
import { IdCardIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useNeedsMigration } from "@/hooks/use-game-accounts";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export function HeaderGameAccountsButton() {
  const t = useTranslations();

  const { isAuthenticated } = useConvexAuth();

  const needsMigration = useNeedsMigration();

  if (!isAuthenticated) {
    return null;
  }

  const button = (
    <Button
      variant={needsMigration ? "default" : "ghost"}
      size="sm"
      asChild
      className={cn(
        needsMigration && "bg-amber-400 text-amber-950 hover:bg-amber-300",
      )}
    >
      <Link href="/user/game-accounts">
        <IdCardIcon />

        <span className="max-md:sr-only">{t("common.gameAccounts.title")}</span>

        {needsMigration && (
          <span className="sr-only">
            {t("common.gameAccounts.legacy.pending")}
          </span>
        )}
      </Link>
    </Button>
  );

  if (!needsMigration) {
    return button;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>

      <TooltipContent>{t("common.gameAccounts.legacy.pending")}</TooltipContent>
    </Tooltip>
  );
}
