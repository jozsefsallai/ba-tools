"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { PlannerEditor } from "@/app/[locale]/cafe-planner/_components/planner-editor";
import { blankContent } from "@/app/[locale]/cafe-planner/_lib/blank-layout";
import {
  cafeDataContext,
  useCafeCatalog,
} from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import { useOfflinePage } from "@/app/[locale]/cafe-planner/_lib/use-offline-page";
import { Button } from "@/components/ui/button";
import type { CafeCatalog } from "@/lib/game-data/contract";

type OpenPlannerProps = {
  catalog: CafeCatalog;
};

type CatalogStatusProps = {
  failed: boolean;
  onRetry: () => void;
};

export function CatalogStatus({ failed, onRetry }: CatalogStatusProps) {
  const t = useTranslations();

  if (!failed) {
    return (
      <div className="flex flex-1 items-center justify-center gap-2 text-muted-foreground">
        <LoaderCircleIcon className="size-5 animate-spin" />
        {t("common.loading")}
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-muted-foreground">
        {t("tools.cafePlanner.failedToLoad")}
      </p>

      <Button onClick={onRetry}>{t("tools.cafePlanner.retry")}</Button>
    </div>
  );
}

function OpenPlanner({ catalog }: OpenPlannerProps) {
  const t = useTranslations();

  const blank = useMemo(
    () => blankContent(catalog, t("tools.cafePlanner.layouts.defaultName")),
    [
      catalog,
      t,
    ],
  );

  return <PlannerEditor blank={blank} />;
}

export function CafePlanner() {
  const { state, retry } = useCafeCatalog();

  useOfflinePage();

  if (state.status !== "ready") {
    return <CatalogStatus failed={state.status === "failed"} onRetry={retry} />;
  }

  return (
    <cafeDataContext.Provider value={state.data}>
      <OpenPlanner catalog={state.data.catalog} />
    </cafeDataContext.Provider>
  );
}
