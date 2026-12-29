"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { StudioEditor } from "@/app/[locale]/cafe-studio/_components/studio-editor";
import { blankContent } from "@/app/[locale]/cafe-studio/_lib/blank-layout";
import {
  cafeDataContext,
  useCafeCatalog,
  useCafeData,
  usePresentIds,
} from "@/app/[locale]/cafe-studio/_lib/cafe-data";
import { useOfflinePage } from "@/app/[locale]/cafe-studio/_lib/use-offline-page";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics/posthog.client";
import { parseVisitors, VISITORS_PARAM } from "@/lib/cafe-studio/visitors-link";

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

function OpenStudio() {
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

  // The students load after the furniture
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
    <StudioEditor
      blank={blank}
      guests={isUnknown ? null : guests}
      onGuestsChange={changeGuests}
    />
  );
}

export function CafeStudio() {
  const { data, hasFailed, retry } = useCafeCatalog();

  useOfflinePage();

  if (!data) {
    return <CatalogStatus failed={hasFailed} onRetry={retry} />;
  }

  return (
    <cafeDataContext.Provider value={data}>
      <OpenStudio />
    </cafeDataContext.Provider>
  );
}
