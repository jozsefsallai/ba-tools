import { useAuth } from "@clerk/nextjs";
import { useConvex, useConvexAuth } from "convex/react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { useCurrentUser } from "@/hooks/use-current-user";
import { layoutStore, visibleLayouts } from "@/lib/cafe-planner/layout-store";
import { LayoutSync } from "@/lib/cafe-planner/layout-sync";
import { MAX_LAYOUT_NAME_LENGTH } from "@/lib/cafe-planner/saved-layout";

const NO_FAILURES: ReadonlySet<string> = new Set();

export function useCafeLayouts() {
  const data = useSyncExternalStore(
    layoutStore.subscribe,
    layoutStore.getSnapshot,
    layoutStore.getServerSnapshot,
  );

  const storageFailed = useSyncExternalStore(
    layoutStore.subscribe,
    layoutStore.hasStorageFailed,
    () => false,
  );

  const layouts = useMemo(
    () => visibleLayouts(data),
    [
      data,
    ],
  );

  return {
    layouts,
    currentId: data.currentId,
    userId: data.userId,
    storageFailed,
  };
}

/**
 * Tells the store who's signed in, and returns whether that's known. Until then, and without
 * a connection, the store has whoever it was last time.
 */
export function useCafeLayoutUser() {
  const { isLoaded, isSignedIn } = useAuth();

  const user = useCurrentUser();

  const userId = isLoaded && !isSignedIn ? null : user?._id;

  useEffect(() => {
    if (userId !== undefined) {
      layoutStore.setUser(userId);
    }
  }, [
    userId,
  ]);

  return userId !== undefined;
}

export function useCafeLayoutSync() {
  const t = useTranslations();

  const convex = useConvex();

  const { isAuthenticated } = useConvexAuth();

  const [failedIds, setFailedIds] = useState(NO_FAILURES);

  useCafeLayoutUser();

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    const sync = new LayoutSync(convex, {
      copyName: (name) =>
        t("tools.cafePlanner.layouts.conflictName", {
          name,
        }).slice(0, MAX_LAYOUT_NAME_LENGTH),
      onConflict: () => {
        toast.info(t("tools.cafePlanner.layouts.conflict"));
      },
      onFailuresChange: setFailedIds,
    });

    sync.start();

    return () => {
      sync.stop();
      setFailedIds(NO_FAILURES);
    };
  }, [
    convex,
    isAuthenticated,
    t,
  ]);

  return failedIds;
}
