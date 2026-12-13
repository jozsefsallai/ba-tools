"use client";

import { ChevronLeftIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { Id } from "~convex/dataModel";

type PresetsLinkProps = {
  href: string;
  title: string;
  description: string;
};

function PresetsLink({ href, title, description }: PresetsLinkProps) {
  return (
    <Button
      className="h-auto justify-start p-6 text-left whitespace-normal"
      variant="outline"
      asChild
    >
      <Link href={href}>
        <span>
          <strong className="block text-base">{title}</strong>

          <span className="text-sm font-normal text-muted-foreground">
            {description}
          </span>
        </span>
      </Link>
    </Button>
  );
}

export function PVPPresetsView({ seasonId }: { seasonId: Id<"pvpSeason"> }) {
  const t = useTranslations();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="sm" asChild>
          <Link href={`/pvp/${seasonId}`}>
            <ChevronLeftIcon />
          </Link>
        </Button>

        <h1 className="text-xl font-bold">{t("tools.pvp.presets.title")}</h1>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <PresetsLink
          href={`/pvp/${seasonId}/presets/formations`}
          title={t("tools.pvp.presets.formationTitle")}
          description={t("tools.pvp.presets.formationDescription")}
        />

        <PresetsLink
          href={`/pvp/${seasonId}/presets/opponents`}
          title={t("tools.pvp.presets.enemyTitle")}
          description={t("tools.pvp.presets.enemyDescription")}
        />
      </div>
    </div>
  );
}
