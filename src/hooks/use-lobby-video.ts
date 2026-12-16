import { useSyncExternalStore } from "react";
import { getLobbyVideo, subscribeLobbyVideo } from "@/lib/memorial-lobby/video";

function isRendering() {
  return getLobbyVideo().progress !== null;
}

export function useLobbyVideo() {
  return useSyncExternalStore(
    subscribeLobbyVideo,
    getLobbyVideo,
    getLobbyVideo,
  );
}

export function useLobbyVideoRendering() {
  return useSyncExternalStore(subscribeLobbyVideo, isRendering, isRendering);
}
