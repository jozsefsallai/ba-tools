"use client";

import { useTranslations } from "next-intl";
import { VisitorIcons } from "@/app/[locale]/cafe-visit-tracker/_components/shared";
import { SignedOutToolView } from "@/components/auth/signed-out-tool-view";
import { Readout } from "@/components/common/readout";
import { useStudents } from "@/hooks/use-students";
import { GAME_SERVER_NAMES } from "@/lib/types";

export function CafeSignedOut() {
  const t = useTranslations();

  const { students } = useStudents();

  const exampleIds = students.slice(0, 10).map((student) => student.id);

  return (
    <SignedOutToolView
      title={t("tools.cafeVisitTracker.title")}
      description={t("tools.cafeVisitTracker.signedOut.description")}
      features={[
        t("tools.cafeVisitTracker.signedOut.featureVisits"),
        t("tools.cafeVisitTracker.signedOut.featureScan"),
        t("tools.cafeVisitTracker.signedOut.featureStatistics"),
      ]}
      example={
        <div className="flex flex-col gap-5">
          <div className="flex items-baseline justify-between gap-3">
            <div className="truncate text-lg font-semibold">
              {t("tools.cafeVisitTracker.signedOut.exampleName")}
            </div>

            <span className="shrink-0 text-sm text-muted-foreground">
              {GAME_SERVER_NAMES.NA}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm text-muted-foreground">
              {t("tools.cafeVisitTracker.cafeNumber", {
                number: 1,
              })}
            </span>

            <VisitorIcons studentIds={exampleIds.slice(0, 5)} />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-sm text-muted-foreground">
              {t("tools.cafeVisitTracker.cafeNumber", {
                number: 2,
              })}
            </span>

            <VisitorIcons studentIds={exampleIds.slice(5, 10)} />
          </div>

          <Readout
            items={[
              {
                label: t("tools.cafeVisitTracker.trackedCycles"),
                value: "248",
              },
              {
                label: t("tools.cafeVisitTracker.totalVisits"),
                value: "1,240",
              },
            ]}
          />
        </div>
      }
    />
  );
}
