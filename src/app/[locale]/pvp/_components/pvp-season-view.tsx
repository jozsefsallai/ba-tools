"use client";

import { CalendarDaysIcon, PencilIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { PVPMatchesList } from "@/app/[locale]/pvp/_components/pvp-matches-list";
import { PVPSeasonEditDialog } from "@/app/[locale]/pvp/_components/pvp-season-edit-dialog";
import { usePVPSeasonQuery } from "@/app/[locale]/pvp/_components/pvp-season-provider";
import { MessageBox } from "@/components/common/message-box";
import { Button } from "@/components/ui/button";
import type { Doc, Id } from "~convex/dataModel";

export type PVPSeasonViewProps = {
  seasonId: Id<"pvpSeason">;
};

function SeasonNotConfigured({ season }: { season: Doc<"pvpSeason"> }) {
  const t = useTranslations();

  return (
    <div className="relative isolate overflow-hidden rounded-xl border bg-card/30 px-6 py-12 shadow-sm sm:px-12">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,oklch(var(--primary)/0.12),transparent_65%)]" />

      <div className="relative mx-auto flex max-w-xl flex-col items-center text-center">
        <div className="mb-5 flex size-14 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary shadow-sm">
          <CalendarDaysIcon className="size-7" aria-hidden="true" />
        </div>

        <h2 className="text-2xl font-semibold tracking-tight">
          {t("tools.pvp.season.notConfiguredTitle")}
        </h2>

        <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
          {t("tools.pvp.season.notConfiguredDescription")}
        </p>

        <div className="mt-7">
          <PVPSeasonEditDialog season={season}>
            <Button>
              <PencilIcon />
              {t("tools.pvp.seasonEdit.edit")}
            </Button>
          </PVPSeasonEditDialog>
        </div>
      </div>
    </div>
  );
}

export function PVPSeasonView({ seasonId }: PVPSeasonViewProps) {
  const t = useTranslations();

  const { data: season } = usePVPSeasonQuery();

  if (!season) {
    return <MessageBox>{t("common.loading")}</MessageBox>;
  }

  if (!season.seasonNumber) {
    return <SeasonNotConfigured season={season} />;
  }

  return (
    <PVPMatchesList seasonId={seasonId} seasonNumber={season.seasonNumber} />
  );
}
