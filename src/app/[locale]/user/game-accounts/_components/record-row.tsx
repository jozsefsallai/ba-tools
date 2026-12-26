"use client";

import {
  CoffeeIcon,
  GiftIcon,
  IdCardIcon,
  type LucideIcon,
  SquareTextIcon,
  SwordsIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import type { Translate } from "@/i18n/types";
import { isArchived, type RecordSummary } from "@/lib/game-accounts/groups";
import type { RecordTable } from "@/lib/game-accounts/records";

export const RECORD_ICONS: Record<RecordTable, LucideIcon> = {
  roster: IdCardIcon,
  recruitmentAccount: SquareTextIcon,
  cafeAccount: CoffeeIcon,
  pvpSeason: SwordsIcon,
  giftInventory: GiftIcon,
};

type RecordRowProps = {
  record: RecordSummary;
  hideName?: boolean;
  linked?: boolean;
  action?: ReactNode;
};

function recordHref({ table, id }: RecordSummary) {
  switch (table) {
    case "roster":
      return `/rosters/edit/${id}`;

    case "recruitmentAccount":
      return `/recruitment-tracker/${id}`;

    case "cafeAccount":
      return `/cafe-visit-tracker/${id}`;

    case "pvpSeason":
      return `/pvp/${id}`;

    case "giftInventory":
      return `/bond?inventory=${id}`;
  }
}

export function recordDetail(t: Translate, record: RecordSummary) {
  switch (record.table) {
    case "roster":
      return t("common.gameAccounts.details.students", {
        count: record.studentCount,
      });

    case "recruitmentAccount":
      return t("common.gameAccounts.details.pulls", {
        count: record.pullCount,
      });

    case "cafeAccount":
      return t("common.gameAccounts.details.cycles", {
        count: record.cycleCount,
      });

    case "pvpSeason":
      return record.seasonNumber === undefined
        ? t("common.gameAccounts.details.noSeason")
        : t("common.gameAccounts.details.season", {
            number: record.seasonNumber,
          });

    case "giftInventory":
      return t("common.gameAccounts.details.gifts", {
        count: record.giftCount,
      });
  }
}

export function RecordRow({
  record,
  hideName = false,
  linked = false,
  action,
}: RecordRowProps) {
  const t = useTranslations();

  const Icon = RECORD_ICONS[record.table];
  const kind = t(`common.gameAccounts.records.${record.table}`);
  const detail = recordDetail(t, record);

  return (
    <li className="flex min-h-12 items-center gap-3 py-1.5 pr-2 pl-4">
      <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />

      <div className="grid min-w-0 flex-1 gap-x-4 text-sm sm:grid-cols-[10rem_minmax(0,1fr)_auto] sm:items-baseline">
        {linked ? (
          <Link
            href={recordHref(record)}
            className="w-fit underline-offset-4 hover:underline focus-visible:underline"
          >
            {kind}
          </Link>
        ) : (
          <span className="max-sm:text-xs max-sm:text-muted-foreground">
            {kind}
          </span>
        )}

        <span className="truncate font-medium empty:max-sm:hidden">
          {!hideName &&
            (record.name?.trim() || t("common.gameAccounts.records.unnamed"))}
        </span>

        <span className="text-muted-foreground tabular-nums max-sm:text-xs">
          {isArchived(record)
            ? t("common.gameAccounts.records.archived", {
                detail,
              })
            : detail}
        </span>
      </div>

      {action}
    </li>
  );
}
