import type {
  MemorialLobbyVariantKind,
  StudentVoiceManifest,
} from "@/lib/game-data/contract";
import {
  hasKoreanVoice,
  type LobbyVoice,
  talkTimings,
} from "@/lib/memorial-lobby/voice";
import type { ResolvedMemorialLobby } from "@/lib/student-spine";

export type LobbyVersion = "jp" | "original" | MemorialLobbyVariantKind;

export function listLobbyVersions({
  variants,
}: ResolvedMemorialLobby): LobbyVersion[] {
  if (variants.length === 0) {
    return [];
  }

  const kinds = variants.map((v) => v.kind);

  return [
    // Lobbies Global didn't replace are the same on both servers.
    kinds.includes("global") ? "jp" : "original",
    ...kinds,
  ];
}

// Global times subtitles to the Korean voice, and to the Japanese one where it
// has lobbies of its own.
export function lobbyTalkTimings(
  manifest: StudentVoiceManifest,
  version: LobbyVersion | null,
  voice: LobbyVoice,
) {
  const globalTiming =
    version === "global" ||
    (version !== "jp" && voice === "kr" && hasKoreanVoice(manifest));

  return talkTimings(manifest, globalTiming);
}
