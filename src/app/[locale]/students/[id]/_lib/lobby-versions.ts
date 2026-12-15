import type { MemorialLobbyVariantKind } from "@/lib/game-data/contract";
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
