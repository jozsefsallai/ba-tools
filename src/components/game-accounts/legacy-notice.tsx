"use client";

import { IdCardIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { LinkableRecord } from "@/hooks/use-game-accounts";
import { Link } from "@/i18n/navigation";
import type { RecordTable } from "@/lib/game-accounts/records";

type LegacyNoticeProps = {
  table: RecordTable;
  records: LinkableRecord[] | undefined;
  single?: boolean;
};

export function LegacyNotice({ table, records, single }: LegacyNoticeProps) {
  const t = useTranslations();

  const count =
    records?.filter(({ gameAccountId }) => !gameAccountId).length ?? 0;

  if (count === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-md border bg-muted/40 py-3 pr-3 pl-4 text-sm">
      <IdCardIcon aria-hidden className="size-5 text-muted-foreground" />

      <p className="min-w-0 flex-1 basis-60">
        <span className="font-medium">
          {t(
            single
              ? "common.gameAccounts.legacy.single"
              : "common.gameAccounts.legacy.message",
            {
              table,
              count,
            },
          )}
        </span>{" "}
        <span className="text-muted-foreground">
          {t("common.gameAccounts.legacy.explanation")}
        </span>
      </p>

      <Button variant="outline" size="sm" asChild className="max-sm:w-full">
        <Link href="/user/game-accounts/migrate">
          {t("common.gameAccounts.legacy.action")}
        </Link>
      </Button>
    </div>
  );
}
