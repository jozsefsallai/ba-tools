"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { useLobbyVideo, useLobbyVideoRendering } from "@/hooks/use-lobby-video";
import { usePathname } from "@/i18n/navigation";
import { getLobbyVideo, hideLobbyVideo } from "@/lib/memorial-lobby/video";

const MemorialLobbyVideoDialog = dynamic(
  () =>
    import("@/components/memorial-lobby/memorial-lobby-video-dialog").then(
      (m) => m.MemorialLobbyVideoDialog,
    ),
  {
    ssr: false,
  },
);

export function MemorialLobbyVideo() {
  const { request } = useLobbyVideo();

  const rendering = useLobbyVideoRendering();

  const pathname = usePathname();

  useEffect(() => {
    if (getLobbyVideo().progress === null) {
      hideLobbyVideo();
    }
  }, [
    pathname,
  ]);

  useEffect(() => {
    if (!rendering) {
      return;
    }

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [
    rendering,
  ]);

  return request && <MemorialLobbyVideoDialog request={request} />;
}
