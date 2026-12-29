import { useCallback, useRef } from "react";
import type { AnalyticsEvents } from "@/lib/analytics/events";
import { track } from "@/lib/analytics/posthog.client";
import type { CafeView } from "@/lib/cafe-planner/scene";

type VisitSource = AnalyticsEvents["cafe_first_person_opened"]["source"];

export function useVisitTracking(source: VisitSource) {
  const hasPatted = useRef(false);
  const hasPickedUp = useRef(false);

  const trackView = useCallback(
    (view: CafeView, studentCount: number) => {
      if (view === "first-person") {
        track("cafe_first_person_opened", {
          source,
          student_count: studentCount,
        });
      }
    },
    [
      source,
    ],
  );

  const trackHeadpat = useCallback(
    (_characterId: number, view: CafeView) => {
      if (!hasPatted.current) {
        hasPatted.current = true;

        track("cafe_student_patted", {
          source,
          view,
        });
      }
    },
    [
      source,
    ],
  );

  const trackPickUp = useCallback(
    (_characterId: number, view: CafeView) => {
      if (!hasPickedUp.current) {
        hasPickedUp.current = true;

        track("cafe_student_picked_up", {
          source,
          view,
        });
      }
    },
    [
      source,
    ],
  );

  return {
    trackView,
    trackHeadpat,
    trackPickUp,
  };
}
