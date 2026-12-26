import { useSyncExternalStore } from "react";
import { canShareScreen } from "@/lib/scan-video/screen";

function noSubscription() {
  return () => {};
}

export function useCanShareScreen() {
  return useSyncExternalStore(noSubscription, canShareScreen, () => false);
}
