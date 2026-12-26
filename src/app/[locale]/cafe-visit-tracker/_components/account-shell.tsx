"use client";

import { ChevronLeftIcon, SettingsIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { AccountDialog } from "@/app/[locale]/cafe-visit-tracker/_components/account-dialog";
import { useCafeAccount } from "@/app/[locale]/cafe-visit-tracker/_components/shared";
import { LinkTabs } from "@/components/common/link-tabs";
import { MessageBox } from "@/components/common/message-box";
import { LegacyNotice } from "@/components/game-accounts/legacy-notice";
import { Button } from "@/components/ui/button";
import { Link, usePathname } from "@/i18n/navigation";
import { GAME_SERVER_NAMES } from "@/lib/types";
import type { Id } from "~convex/dataModel";

type CafeAccountShellProps = {
  accountId: Id<"cafeAccount">;
  children: ReactNode;
};

export function CafeAccountShell({
  accountId,
  children,
}: CafeAccountShellProps) {
  const t = useTranslations();

  const pathname = usePathname();

  const account = useCafeAccount(accountId);

  const [editOpen, setEditOpen] = useState(false);

  if (account === undefined) {
    return <MessageBox>{t("common.loading")}</MessageBox>;
  }

  if (!account) {
    return <MessageBox>{t("tools.cafeVisitTracker.failedToLoad")}</MessageBox>;
  }

  const basePath = `/cafe-visit-tracker/${accountId}`;
  const onFurniture = pathname.endsWith("/furniture");
  const onStatistics = pathname.endsWith("/statistics");

  const tabs = [
    {
      href: basePath,
      label: t("tools.cafeVisitTracker.tabs.visits"),
      active: !onFurniture && !onStatistics,
    },
    {
      href: `${basePath}/statistics`,
      label: t("tools.cafeVisitTracker.tabs.statistics"),
      active: onStatistics,
    },
    {
      href: `${basePath}/furniture`,
      label: t("tools.cafeVisitTracker.tabs.furniture"),
      active: onFurniture,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Button
          variant="ghost"
          size="sm"
          asChild
          className="-ml-2 self-start text-muted-foreground"
        >
          <Link href="/cafe-visit-tracker">
            <ChevronLeftIcon />

            {t("common.backTo", {
              destination: t("tools.cafeVisitTracker.title"),
            })}
          </Link>
        </Button>

        <div className="flex items-center justify-between gap-4 max-sm:flex-col max-sm:items-stretch">
          <div className="flex min-w-0 items-baseline gap-3">
            <h1 className="truncate text-xl font-bold">{account.name}</h1>

            <span className="shrink-0 text-sm text-muted-foreground">
              {GAME_SERVER_NAMES[account.gameServer]}
            </span>
          </div>

          <Button variant="outline" onClick={() => setEditOpen(true)}>
            <SettingsIcon />
            {t("tools.cafeVisitTracker.editAccount")}
          </Button>
        </div>
      </div>

      <LegacyNotice
        single
        table="cafeAccount"
        records={[
          account,
        ]}
      />

      <LinkTabs tabs={tabs} />

      {children}

      <AccountDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        account={account}
      />
    </div>
  );
}
