"use client";

import { useTranslations } from "next-intl";
import {
  MemorialLobbyViewer,
  type MemorialLobbyViewerProps,
} from "@/components/memorial-lobby/memorial-lobby-viewer";
import { useMemorialLobby } from "@/hooks/use-memorial-lobby";

type MemorialLobbyLoaderProps = Omit<
  MemorialLobbyViewerProps,
  "lobbies" | "posterStudentId" | "studentId"
> & {
  studentId: string;
};

export function MemorialLobbyLoader(props: MemorialLobbyLoaderProps) {
  const t = useTranslations();

  const lobby = useMemorialLobby(props.studentId);

  if (lobby.status === "loading") {
    return (
      <div className="bg-muted aspect-[4/3] w-full animate-pulse rounded-lg border" />
    );
  }

  if (lobby.status === "failed") {
    return (
      <div className="bg-muted/50 text-muted-foreground flex aspect-[4/3] w-full items-center justify-center rounded-lg border p-6 text-center text-sm">
        {t("tools.students.detail.memorialLobby.error")}
      </div>
    );
  }

  return (
    <MemorialLobbyViewer
      lobbies={lobby.manifest.lobbies}
      posterStudentId={props.studentId}
      {...props}
    />
  );
}
