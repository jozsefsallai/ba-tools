"use client";

import { useQuery } from "convex/react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { usePathname } from "@/i18n/navigation";
import type { Translate } from "@/i18n/types";
import type { PageBreadcrumb } from "@/lib/breadcrumbs";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

type BreadcrumbInfo = {
  label: string;
  group?: string;
  href: string;
};

type PathLabel = Omit<BreadcrumbInfo, "href"> & {
  href?: string;
};

// Matched by prefix in this order, so longer paths come before the paths they
// start with
function buildPathLabels(t: Translate): Record<string, PathLabel> {
  return {
    "/bond": {
      label: t("common.header.nav.gameplay.bond"),
      group: t("common.header.nav.gameplay.title"),
    },
    "/timeline-visualizer": {
      label: t("common.header.nav.gameplay.timelineVisualizer"),
      group: t("common.header.nav.gameplay.title"),
    },
    "/inventory-management": {
      label: t("common.header.nav.gameplay.inventoryManagement"),
      group: t("common.header.nav.gameplay.title"),
    },
    "/railroad-puzzle-solver": {
      label: t("common.header.nav.gameplay.railroadPuzzleSolver"),
      group: t("common.header.nav.gameplay.title"),
    },
    "/raid-score-calculator": {
      label: t("common.header.nav.gameplay.raidScore"),
      group: t("common.header.nav.gameplay.title"),
    },
    "/inventory-scanner": {
      label: t("common.header.nav.gameplay.inventoryScanner"),
      group: t("common.header.nav.gameplay.title"),
    },
    "/student-exp-calculator": {
      label: t("common.header.nav.gameplay.studentExp"),
      group: t("common.header.nav.gameplay.title"),
    },
    "/pvp/search": {
      label: t("common.header.nav.gameplay.pvpSearch"),
      group: t("common.header.nav.gameplay.title"),
    },
    "/pvp": {
      label: t("common.header.nav.gameplay.pvp"),
      group: t("common.header.nav.gameplay.title"),
    },
    "/formation-display": {
      label: t("common.header.nav.misc.formationDisplay"),
      group: t("common.header.nav.misc.title"),
    },
    "/recruitment-tracker": {
      label: t("common.header.nav.misc.recruitment"),
      group: t("common.header.nav.misc.title"),
    },
    "/cafe-visit-tracker": {
      label: t("common.header.nav.misc.cafeVisits"),
      group: t("common.header.nav.misc.title"),
    },
    "/cafe-planner": {
      label: t("common.header.nav.misc.cafePlanner"),
      group: t("common.header.nav.misc.title"),
    },
    "/rosters": {
      label: t("common.header.nav.misc.roster"),
      group: t("common.header.nav.misc.title"),
    },
    "/title-generator": {
      label: t("common.header.nav.misc.titleGenerator"),
      group: t("common.header.nav.misc.title"),
    },
    "/gacha-rate-stats": {
      label: t("common.header.nav.misc.gachaRateStats"),
      group: t("common.header.nav.misc.title"),
    },
    "/scenario-image-generator": {
      label: t("common.header.nav.misc.scenarioImageGenerator"),
      group: t("common.header.nav.misc.title"),
    },
    "/global/banners": {
      label: t("common.header.nav.resouces.glBanners"),
      group: t("common.header.nav.resouces.title"),
    },
    "/global/roadmap": {
      label: t("common.header.nav.resouces.glRoadmap"),
      group: t("common.header.nav.resouces.title"),
    },
    "/students": {
      label: t("common.header.nav.resouces.students"),
      group: t("common.header.nav.resouces.title"),
    },
    "/recollection-lobbies": {
      label: t("common.header.nav.misc.recollectionLobbies"),
      group: t("common.header.nav.resouces.title"),
    },
    "/missions": {
      label: t("common.header.nav.resouces.missions"),
      group: t("common.header.nav.resouces.title"),
    },
    "/games/flappy-peroro": {
      label: t("common.header.nav.games.flappyPeroro"),
      group: t("common.header.nav.games.title"),
    },
    "/timelines/g/": {
      label: t("common.header.nav.gameplay.timelineVisualizer"),
      group: t("common.header.nav.gameplay.title"),
      href: "/timeline-visualizer",
    },
    "/timelines/": {
      label: t("common.header.nav.gameplay.timelineVisualizer"),
      group: t("common.header.nav.gameplay.title"),
      href: "/timeline-visualizer",
    },
    "/user/game-accounts": {
      label: t("common.gameAccounts.title"),
    },
    "/user/formations": {
      label: "My Formations",
    },
    "/user/timelines": {
      label: "My Timelines",
    },
    "/credits": {
      label: "Credits",
    },
    "/changelog": {
      label: "Changelog",
    },
  };
}

function useToolBreadcrumb(): BreadcrumbInfo | null {
  const t = useTranslations();

  const pathname = usePathname();

  return useMemo(() => {
    const match = Object.entries(buildPathLabels(t)).find(([path]) =>
      pathname.startsWith(path),
    );

    if (!match) {
      return null;
    }

    const [path, { label, group, href }] = match;

    return {
      label,
      group,
      href: href ?? path,
    };
  }, [
    pathname,
    t,
  ]);
}

function extractTimelineIdFromPath(pathname: string): string | null {
  return pathname.match(/^\/timelines\/([^/]+)$/)?.[1] ?? null;
}

function extractTimelineGroupIdFromPath(pathname: string): string | null {
  return pathname.match(/^\/timelines\/g\/([^/]+)$/)?.[1] ?? null;
}

function useEditingItemName(): string | null {
  const t = useTranslations();

  const pathname = usePathname();

  const searchParams = useSearchParams();
  const searchId = searchParams.get("id");

  const isEditingTimeline = pathname === "/timeline-visualizer" && !!searchId;
  const isEditingFormation = pathname === "/formation-display" && !!searchId;

  const viewingTimelineId = extractTimelineIdFromPath(pathname);
  const viewingGroupId = extractTimelineGroupIdFromPath(pathname);

  const editingTimeline = useQuery(
    api.timeline.getOwnById,
    isEditingTimeline
      ? {
          id: searchId as Id<"timeline">,
        }
      : "skip",
  );

  const editingFormation = useQuery(
    api.formation.getById,
    isEditingFormation
      ? {
          id: searchId as Id<"formation">,
        }
      : "skip",
  );

  const viewingTimeline = useQuery(
    api.timeline.getById,
    viewingTimelineId
      ? {
          id: viewingTimelineId as Id<"timeline">,
        }
      : "skip",
  );

  const viewingGroup = useQuery(
    api.timelineGroup.getById,
    viewingGroupId
      ? {
          id: viewingGroupId as Id<"timelineGroup">,
        }
      : "skip",
  );

  if (isEditingTimeline && editingTimeline) {
    return editingTimeline.name || t("common.untitledTimeline");
  }

  if (isEditingFormation && editingFormation) {
    return editingFormation.name || t("common.untitledFormation");
  }

  if (viewingTimelineId && viewingTimeline) {
    return viewingTimeline.name || t("common.untitledTimeline");
  }

  if (viewingGroupId && viewingGroup) {
    return viewingGroup.name || t("common.untitledTimelineGroup");
  }

  return null;
}

function makeBreadcrumbs(
  tool: BreadcrumbInfo | null,
  itemName?: string | null,
): PageBreadcrumb[] {
  if (!tool) {
    return [
      {
        label: "Home",
      },
    ];
  }

  const breadcrumbs: PageBreadcrumb[] = [];

  if (tool.group) {
    breadcrumbs.push({
      label: tool.group,
      href: "/",
    });
  }

  if (!itemName) {
    breadcrumbs.push({
      label: tool.label,
    });

    return breadcrumbs;
  }

  breadcrumbs.push(
    {
      label: tool.label,
      href: tool.href,
    },
    {
      label: itemName,
    },
  );

  return breadcrumbs;
}

export function useDefaultBreadcrumbs(): PageBreadcrumb[] {
  return makeBreadcrumbs(useToolBreadcrumb());
}

export function useEditingBreadcrumbs(): PageBreadcrumb[] | null {
  const tool = useToolBreadcrumb();

  const itemName = useEditingItemName();

  return itemName ? makeBreadcrumbs(tool, itemName) : null;
}
