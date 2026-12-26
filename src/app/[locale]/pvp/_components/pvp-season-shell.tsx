"use client";

import { useUser } from "@clerk/nextjs";
import { ImagesIcon, PencilIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { PVPBulkImportDialog } from "@/app/[locale]/pvp/_components/pvp-bulk-import-dialog";
import { PVPSeasonEditDialog } from "@/app/[locale]/pvp/_components/pvp-season-edit-dialog";
import { usePVPSeasonQuery } from "@/app/[locale]/pvp/_components/pvp-season-provider";
import { LinkTabs } from "@/components/common/link-tabs";
import { MessageBox } from "@/components/common/message-box";
import { LegacyNotice } from "@/components/game-accounts/legacy-notice";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, usePathname } from "@/i18n/navigation";
import { isSuperUser } from "@/lib/auth/roles";
import type { Doc, Id } from "~convex/dataModel";

const SECTIONS = [
  {
    key: "matches",
    path: "",
  },
  {
    key: "statistics",
    path: "/statistics",
  },
  {
    key: "formationPresets",
    path: "/presets/formations",
  },
  {
    key: "enemyPresets",
    path: "/presets/opponents",
  },
] as const;

type Section = (typeof SECTIONS)[number]["key"];

type PVPSeasonShellProps = {
  seasonId: Id<"pvpSeason">;
  children: ReactNode;
};

type SectionActionsProps = {
  section: Section;
  seasonId: Id<"pvpSeason">;
  season: Doc<"pvpSeason"> | undefined;
};

function findSection(pathname: string, basePath: string) {
  return SECTIONS.find(
    ({ key, path }) =>
      pathname === `${basePath}${path}` ||
      (key === "statistics" && pathname.startsWith(`${basePath}${path}/`)),
  )?.key;
}

function SeasonHeading({ season }: { season: Doc<"pvpSeason"> }) {
  const t = useTranslations();

  return (
    <div className="min-w-0 flex-1 basis-52">
      <div className="flex items-center gap-1">
        <h1 className="truncate text-xl font-bold">{season.name}</h1>

        <PVPSeasonEditDialog season={season}>
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            aria-label={t("tools.pvp.seasonEdit.edit")}
            title={t("tools.pvp.seasonEdit.edit")}
          >
            <PencilIcon />
          </Button>
        </PVPSeasonEditDialog>
      </div>

      <p className="text-sm text-muted-foreground">
        {season.seasonNumber && (
          <>
            {t("tools.pvp.seasons.number", {
              number: season.seasonNumber,
            })}{" "}
            ·{" "}
          </>
        )}

        {t("tools.pvp.seasons.server", {
          server: season.gameServer,
        })}
      </p>
    </div>
  );
}

function SeasonHeadingSkeleton() {
  return (
    <div className="flex h-13 min-w-0 flex-1 basis-52 flex-col justify-center gap-2">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-4 w-44" />
    </div>
  );
}

function SectionActions({ section, seasonId, season }: SectionActionsProps) {
  const t = useTranslations();

  const { user } = useUser();

  if (section === "formationPresets") {
    return (
      <Button asChild className="max-sm:flex-1 max-sm:has-[>svg]:px-2">
        <Link href={`/pvp/${seasonId}/presets/formations/new`}>
          <PlusIcon />
          {t("tools.pvp.presets.createFormation")}
        </Link>
      </Button>
    );
  }

  if (section === "enemyPresets") {
    return (
      <Button asChild className="max-sm:flex-1 max-sm:has-[>svg]:px-2">
        <Link href={`/pvp/${seasonId}/presets/opponents/new`}>
          <PlusIcon />
          {t("tools.pvp.presets.createEnemy")}
        </Link>
      </Button>
    );
  }

  // Matches can't be recorded before the season has its in-game number.
  if (section !== "matches" || (season && !season.seasonNumber)) {
    return null;
  }

  return (
    <>
      {isSuperUser(user) && <PVPBulkImportDialog seasonId={seasonId} />}

      <Button
        variant="outline"
        asChild
        className="max-sm:flex-1 max-sm:has-[>svg]:px-2"
      >
        <Link href={`/pvp/${seasonId}/match/import`}>
          <ImagesIcon />
          {t("tools.pvp.screenshotImport.title")}
        </Link>
      </Button>

      <Button asChild className="max-sm:flex-1 max-sm:has-[>svg]:px-2">
        <Link href={`/pvp/${seasonId}/match/new`}>
          <PlusIcon />
          {t("tools.pvp.season.recordNewMatch")}
        </Link>
      </Button>
    </>
  );
}

export function PVPSeasonShell({ seasonId, children }: PVPSeasonShellProps) {
  const t = useTranslations();

  const pathname = usePathname();

  const { status, data: season } = usePVPSeasonQuery();

  const basePath = `/pvp/${seasonId}`;
  const section = findSection(pathname, basePath);

  if (!section) {
    return children;
  }

  if (status === "error" || (status === "success" && !season)) {
    return (
      <MessageBox className="border-destructive bg-destructive/10 text-xl text-foreground">
        {t("tools.pvp.season.failedToLoad")}
      </MessageBox>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          {season ? (
            <SeasonHeading season={season} />
          ) : (
            <SeasonHeadingSkeleton />
          )}

          <div className="flex flex-wrap items-center gap-2 empty:hidden max-sm:w-full">
            <SectionActions
              section={section}
              seasonId={seasonId}
              season={season ?? undefined}
            />
          </div>
        </div>

        {season && (
          <LegacyNotice
            single
            table="pvpSeason"
            records={[
              season,
            ]}
          />
        )}

        <LinkTabs
          label={season?.name}
          tabs={SECTIONS.map(({ key, path }) => ({
            href: `${basePath}${path}`,
            label: t(`tools.pvp.season.${key}`),
            active: key === section,
          }))}
        />
      </div>

      {children}
    </div>
  );
}
