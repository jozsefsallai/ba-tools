import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import type { StudentVoiceManifest } from "@/lib/game-data/contract";
import type {
  MemorialLobbyEvents,
  MemorialLobbySubtitle,
} from "@/lib/memorial-lobby/renderer";
import {
  type LobbyVersion,
  lobbyTalkTimings,
} from "@/lib/memorial-lobby/versions";
import {
  fetchVoiceManifest,
  type LobbyVoice,
  talkLineNames,
  type VoicePlayer,
  voiceLineUrl,
} from "@/lib/memorial-lobby/voice";

type LobbyTalksOptions = {
  studentId: string | undefined;
  version: LobbyVersion | null;
  voice: LobbyVoice;
  playerRef: RefObject<VoicePlayer | null>;
};

export function useLobbyTalks({
  studentId,
  version,
  voice,
  playerRef,
}: LobbyTalksOptions) {
  const [manifest, setManifest] = useState<StudentVoiceManifest | null>(null);
  const [subtitle, setSubtitle] = useState<MemorialLobbySubtitle | null>(null);

  const manifestRef = useRef<StudentVoiceManifest | null>(null);
  const lastTalkRef = useRef<number | null>(null);

  // The renderer keeps the events it started with.
  const handlersRef = useRef({
    playLine,
    preloadLines,
  });

  handlersRef.current = {
    playLine,
    preloadLines,
  };

  const isGlobalLobby = version === "global";

  const timings = useMemo(
    () => (manifest ? lobbyTalkTimings(manifest, version, voice) : []),
    [
      manifest,
      version,
      voice,
    ],
  );

  const events = useMemo<MemorialLobbyEvents>(
    () => ({
      voiceLine: (name) => handlersRef.current.playLine(name),
      silence: () => playerRef.current?.stop(),
      talk: (group) => handlersRef.current.preloadLines(group),
      subtitle: setSubtitle,
    }),
    [
      playerRef,
    ],
  );

  useEffect(() => {
    handlersRef.current.preloadLines(lastTalkRef.current);
  }, [
    voice,
    isGlobalLobby,
  ]);

  async function loadTalks() {
    if (!studentId) {
      return;
    }

    try {
      const loaded = await fetchVoiceManifest(studentId);

      manifestRef.current = loaded;
      setManifest(loaded);
      handlersRef.current.preloadLines(null);
    } catch (err) {
      console.error("Failed to load the memorial lobby's voice lines", err);
    }
  }

  function lineUrl(name: string) {
    const loaded = manifestRef.current;

    return loaded && studentId
      ? voiceLineUrl(loaded, studentId, name, voice, isGlobalLobby)
      : null;
  }

  function playLine(name: string) {
    const url = lineUrl(name);

    if (url) {
      playerRef.current?.play(url).catch((err) => {
        // Not every browser decodes Ogg Vorbis; the text still shows.
        console.error("Failed to play a voice line", err);
      });
    }
  }

  function preloadLines(group: number | null) {
    const loaded = manifestRef.current;

    lastTalkRef.current = group;

    if (!loaded) {
      return;
    }

    const { talks } = loaded;
    const index = talks.findIndex((talk) => talk.group === group);

    playerRef.current?.preload(
      [
        ...talkLineNames(loaded, talks[index]),
        ...(talks[(index + 1) % talks.length]?.lines ?? []),
      ].flatMap((name) => lineUrl(name) ?? []),
    );
  }

  return {
    manifest,
    subtitle,
    timings,
    events,
    loadTalks,
  };
}
