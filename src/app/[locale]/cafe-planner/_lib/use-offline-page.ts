import { useEffect } from "react";
import { storeOfflinePage } from "@/lib/cafe-planner/offline-page";

// Storing the page isn't urgent, so it waits for the furniture to load
const DELAY_MS = 5000;

// Browsers only list the first 250 loaded files otherwise, and most would be pictures
const RESOURCE_LIMIT = 2000;

export function useOfflinePage() {
  useEffect(() => {
    // Development builds have no service worker to serve it
    if (process.env.NODE_ENV === "development" || !("caches" in window)) {
      return;
    }

    performance.setResourceTimingBufferSize(RESOURCE_LIMIT);

    const timer = window.setTimeout(() => {
      storeOfflinePage().catch(() => {});
    }, DELAY_MS);

    return () => window.clearTimeout(timer);
  }, []);
}
