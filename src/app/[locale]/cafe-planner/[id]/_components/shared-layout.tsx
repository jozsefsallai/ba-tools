"use client";

import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import { CopyIcon, PencilIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useRef } from "react";
import { CafeCanvas } from "@/app/[locale]/cafe-planner/_components/cafe-canvas";
import { CatalogStatus } from "@/app/[locale]/cafe-planner/_components/cafe-planner";
import { ComfortReadout } from "@/app/[locale]/cafe-planner/_components/comfort-readout";
import { ViewControls } from "@/app/[locale]/cafe-planner/_components/view-controls";
import {
  cafeDataContext,
  useCafeCatalog,
} from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import { CreatorByline } from "@/components/common/creator-byline";
import { Button } from "@/components/ui/button";
import { useCafeLayoutUser } from "@/hooks/use-cafe-layouts";
import { Link, useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics/posthog.client";
import { createKey } from "@/lib/cafe-planner/layout";
import { layoutStore } from "@/lib/cafe-planner/layout-store";
import { toLayout } from "@/lib/cafe-planner/saved-layout";
import type { CafeScene } from "@/lib/cafe-planner/scene";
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

  const sceneRef = useRef<CafeScene>(null);

  const layout = useMemo(
    () => toLayout(shared),
    [
      shared,
    ],
  );

  const { ownId } = shared;

  function copyLayout() {
    const { name, room, pieces } = shared;

    layoutStore.save(
      createKey(),
      {
        name,
        room,
        pieces,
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

      <div className="relative min-h-0 flex-1">
        <CafeCanvas sceneRef={sceneRef} layout={layout} selectedKey={null} />

        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-end justify-between gap-2 *:pointer-events-auto">
          <ComfortReadout layout={layout} />
          <ViewControls sceneRef={sceneRef} />
        </div>
      </div>
    </div>
  );
}

export function SharedLayout({ id }: SharedLayoutProps) {
  const t = useTranslations();

  const { state, retry } = useCafeCatalog();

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

  if (state.status !== "ready" || query.status === "pending") {
    return <CatalogStatus failed={state.status === "failed"} onRetry={retry} />;
  }

  return (
    <cafeDataContext.Provider value={state.data}>
      <LayoutView shared={query.data} />
    </cafeDataContext.Provider>
  );
}
