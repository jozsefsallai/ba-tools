"use client";

import { useUser } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { ArchiveIcon, ChartNoAxesCombinedIcon, SwordsIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { PVPView } from "@/app/[locale]/pvp/_components/pvp-view";
import { Separator } from "@/components/ui/separator";
import { Toggle } from "@/components/ui/toggle";
import { Link } from "@/i18n/navigation";
import { api } from "~convex/api";

type ToolLinkCardProps = {
  href: string;
  icon: ReactNode;
  title: string;
  description: string;
};

function ToolLinkCard({ href, icon, title, description }: ToolLinkCardProps) {
  return (
    <Link className="block" href={href}>
      <div className="relative flex h-full items-start gap-4 rounded-md border p-4 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {icon}

        <div>
          <h3 className="text-lg font-semibold">{title}</h3>

          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
    </Link>
  );
}

export function PVPPageClient() {
  const t = useTranslations();

  const { isLoaded, isSignedIn } = useUser();

  const [showArchived, setShowArchived] = useState(false);

  const seasons = useQuery(
    api.pvp.getOwnSeasons,
    isLoaded && isSignedIn ? {} : "skip",
  );

  const archivedCount =
    seasons?.filter((season) => season.archived).length ?? 0;

  const archivedLabel = t("tools.pvp.seasons.archived", {
    count: archivedCount,
  });

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-4">
        <h1 className="text-xl font-bold">{t("tools.pvp.title")}</h1>

        <p>{t("tools.pvp.description")}</p>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <ToolLinkCard
            href="/pvp/search"
            icon={<SwordsIcon className="size-10 shrink-0 text-indigo-300" />}
            title={t("tools.pvp.stats.openSearch")}
            description={t("tools.pvp.stats.description")}
          />

          <ToolLinkCard
            href="/pvp/most-effective-teams"
            icon={
              <ChartNoAxesCombinedIcon className="size-10 shrink-0 text-primary" />
            }
            title={t("tools.pvp.rankings.title")}
            description={t("tools.pvp.rankings.description")}
          />
        </div>
      </div>

      <Separator />

      <section
        className="flex flex-col gap-4"
        aria-labelledby="pvp-tracker-heading"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 id="pvp-tracker-heading" className="text-lg font-semibold">
            {t("tools.pvp.trackerTitle")}
          </h2>

          {isLoaded && isSignedIn && (
            <Toggle
              aria-label={archivedLabel}
              onPressedChange={setShowArchived}
              pressed={showArchived}
              size="sm"
              variant="outline"
            >
              <ArchiveIcon />

              {archivedLabel}
            </Toggle>
          )}
        </div>

        <p className="text-sm text-muted-foreground">
          {t("tools.pvp.trackerDescription")}
        </p>

        <PVPView
          onShowArchivedChange={setShowArchived}
          showArchived={showArchived}
        />
      </section>
    </div>
  );
}
