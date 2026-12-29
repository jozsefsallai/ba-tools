"use client";

import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import { CopyIcon, PencilIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { CatalogStatus } from "@/app/[locale]/cafe-planner/_components/cafe-planner";
import { RoomView } from "@/app/[locale]/cafe-planner/_components/room-view";
import {
  cafeDataContext,
  useCafeCatalog,
  usePresentIds,
  useVisitors,
} from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import { useVisitTracking } from "@/app/[locale]/cafe-planner/_lib/use-visit-tracking";
import { CreatorByline } from "@/components/common/creator-byline";
import { Button } from "@/components/ui/button";
import { useCafeLayoutUser } from "@/hooks/use-cafe-layouts";
import { Link, useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics/posthog.client";
import { createKey } from "@/lib/cafe-planner/layout";
import { layoutStore } from "@/lib/cafe-planner/layout-store";
import { toLayout } from "@/lib/cafe-planner/saved-layout";
import type { CafeScene, CafeView } from "@/lib/cafe-planner/scene";
import { useQueryWithStatus } from "@/lib/convex";
import { api } from "~convex/api";

type SharedLayoutProps = {
  id: string;
};

type LayoutViewProps = {
  shared: FunctionReturnType<typeof api.cafeLayouts.getById>;
};

function LayoutView({ shared }: LayoutViewProps) {
  const t = useTranslations();

  const router = useRouter();

  const isUserKnown = useCafeLayoutUser();

  const [view, setView] = useState<CafeView>("angled");

  const sceneRef = useRef<CafeScene>(null);

  const students = useVisitors(usePresentIds(shared.characterIds));

  const { trackView, trackHeadpat, trackPickUp } = useVisitTracking("shared");

  const callbacks = useMemo(
    () => ({
      onHeadpat: trackHeadpat,
      onPickUp: trackPickUp,
    }),
    [
      trackHeadpat,
      trackPickUp,
    ],
  );

  const { room, pieces, disabledInteractions } = shared;

  const furniture = JSON.stringify({
    room,
    pieces,
    disabledInteractions,
  });

  // Other changes to the layout don't disturb the students
  const layout = useMemo(
    () => toLayout(JSON.parse(furniture)),
    [
      furniture,
    ],
  );

  const { ownId } = shared;

  function copyLayout() {
    const { name, characterIds } = shared;

    layoutStore.save(
      createKey(),
      {
        name,
        room,
        pieces,
        characterIds,
        disabledInteractions,
        visibility: "private",
        showCreator: false,
      },
      isUserKnown ? undefined : null,
    );

    track("cafe_layout_created", {
      source: "shared",
      piece_count: pieces.length,
    });

    router.push("/cafe-planner");
  }

  function changeView(next: CafeView) {
    setView(next);
    trackView(next, students?.length ?? 0);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-2">
        <div className="flex min-w-0 flex-col">
          <h1 className="truncate font-semibold">{shared.name}</h1>
          {shared.user && <CreatorByline user={shared.user} />}
        </div>

        {ownId ? (
          <Button asChild size="sm" variant="outline">
            <Link href="/cafe-planner" onClick={() => layoutStore.open(ownId)}>
              <PencilIcon />
              {t("tools.cafePlanner.shared.open")}
            </Link>
          </Button>
        ) : (
          <Button size="sm" onClick={copyLayout}>
            <CopyIcon />
            {t("tools.cafePlanner.shared.copy")}
          </Button>
        )}
      </div>

      <RoomView
        sceneRef={sceneRef}
        layout={layout}
        selectedKey={null}
        isEditable={false}
        students={students}
        view={view}
        onViewChange={changeView}
        callbacks={callbacks}
      />
    </div>
  );
}

export function SharedLayout({ id }: SharedLayoutProps) {
  const t = useTranslations();

  const { data, hasFailed, retry } = useCafeCatalog();

  const query = useQueryWithStatus(api.cafeLayouts.getById, {
    id,
  });

  if (query.status === "error") {
    const isMissing =
      query.error instanceof ConvexError &&
      query.error.data?.code === "NOT_FOUND";

    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-muted-foreground">
          {t(
            isMissing
              ? "tools.cafePlanner.shared.notFound"
              : "tools.cafePlanner.shared.failed",
          )}
        </p>

        <Button asChild>
          <Link href="/cafe-planner">{t("tools.cafePlanner.shared.back")}</Link>
        </Button>
      </div>
    );
  }

  if (!data || query.status === "pending") {
    return <CatalogStatus failed={!data && hasFailed} onRetry={retry} />;
  }

  return (
    <cafeDataContext.Provider value={data}>
      <LayoutView shared={query.data} />
    </cafeDataContext.Provider>
  );
}
