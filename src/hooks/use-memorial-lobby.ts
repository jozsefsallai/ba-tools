import { useEffect, useState } from "react";
import {
  fetchMemorialLobby,
  type ResolvedMemorialLobbyManifest,
} from "@/lib/student-spine";

type MemorialLobbyState =
  | {
      status: "loading";
    }
  | {
      status: "failed";
    }
  | {
      status: "ready";
      manifest: ResolvedMemorialLobbyManifest;
    };

// "failed" also covers a student without a lobby.
export function useMemorialLobby(studentId: string): MemorialLobbyState {
  const [state, setState] = useState<MemorialLobbyState>({
    status: "loading",
  });

  useEffect(() => {
    let cancelled = false;

    setState({
      status: "loading",
    });

    fetchMemorialLobby(studentId)
      .then((manifest) => {
        if (cancelled) {
          return;
        }

        setState(
          manifest && manifest.lobbies.length > 0
            ? {
                status: "ready",
                manifest,
              }
            : {
                status: "failed",
              },
        );
      })
      .catch((err) => {
        console.error("Failed to load memorial lobby", err);

        if (!cancelled) {
          setState({
            status: "failed",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    studentId,
  ]);

  return state;
}
