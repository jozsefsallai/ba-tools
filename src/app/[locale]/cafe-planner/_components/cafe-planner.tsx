"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { PlannerEditor } from "@/app/[locale]/cafe-planner/_components/planner-editor";
import { blankContent } from "@/app/[locale]/cafe-planner/_lib/blank-layout";
import {
  cafeDataContext,
  useCafeCatalog,
  useCafeData,
  usePresentIds,
} from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import { useOfflinePage } from "@/app/[locale]/cafe-planner/_lib/use-offline-page";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics/posthog.client";
import {
  parseVisitors,
  VISITORS_PARAM,
} from "@/lib/cafe-planner/visitors-link";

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

function OpenPlanner() {
  const t = useTranslations();

  const { catalog, students } = useCafeData();

  const searchParams = useSearchParams();

  const visitors = searchParams.get(VISITORS_PARAM);

  const linkedIds = useMemo(
    () => parseVisitors(visitors),
    [
      visitors,
    ],
  );

  const visitorCount = usePresentIds(linkedIds).length;

  const [guests, setGuests] = useState(linkedIds.length > 0 ? linkedIds : null);

  // The students load after the planner
  const isUnknown = guests === linkedIds && students && visitorCount === 0;

  useEffect(() => {
    if (visitorCount > 0) {
      track("cafe_visitors_opened", {
        student_count: visitorCount,
      });
    }
  }, [
    visitorCount,
  ]);

  const blank = useMemo(
    () => blankContent(catalog, t("tools.cafePlanner.layouts.defaultName")),
    [
      catalog,
      t,
    ],
  );

  function changeGuests(next: number[] | null) {
    setGuests(next);

    if (next === null) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }

  return (
    <PlannerEditor
      blank={blank}
      guests={isUnknown ? null : guests}
      onGuestsChange={changeGuests}
    />
  );
}

export function CafePlanner() {
  const { data, hasFailed, retry } = useCafeCatalog();

  useOfflinePage();

  if (!data) {
    return <CatalogStatus failed={hasFailed} onRetry={retry} />;
  }

  return (
    <cafeDataContext.Provider value={data}>
      <OpenPlanner />
    </cafeDataContext.Provider>
  );
}
