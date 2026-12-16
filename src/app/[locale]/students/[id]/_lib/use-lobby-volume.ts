import { useEffect, useRef, useState } from "react";
import { Storage } from "@/lib/storage";

const DEFAULT_VOLUME = 0.75;

const VOLUME_STORAGE = new Storage<LobbyVolume>("memorial-lobby-volume");

type LobbyVolume = {
  volume: number;
  muted: boolean;
};

function isValidVolume(saved: LobbyVolume | null) {
  return (
    typeof saved?.volume === "number" &&
    saved.volume > 0 &&
    saved.volume <= 1 &&
    typeof saved.muted === "boolean"
  );
}

function readVolume() {
  try {
    const saved = VOLUME_STORAGE.get();

    return isValidVolume(saved) ? saved : null;
  } catch {
    return null;
  }
}

function saveVolume(volume: LobbyVolume) {
  try {
    VOLUME_STORAGE.set(volume);
  } catch {
    // The volume just isn't remembered.
  }
}

export function useLobbyVolume() {
  const [volume, setVolume] = useState(DEFAULT_VOLUME);
  const [muted, setMuted] = useState(false);

  // What unmuting goes back to after the slider was dragged down to 0.
  const settledVolumeRef = useRef(DEFAULT_VOLUME);

  useEffect(() => {
    const saved = readVolume();

    if (saved) {
      settledVolumeRef.current = saved.volume;
      setVolume(saved.volume);
      setMuted(saved.muted);
    }
  }, []);

  function changeVolume(next: number) {
    setVolume(next > 0 ? next : settledVolumeRef.current);
    setMuted(next === 0);
  }

  function commitVolume(next: number) {
    if (next > 0) {
      settledVolumeRef.current = next;
    }

    saveVolume({
      volume: settledVolumeRef.current,
      muted: next === 0,
    });
  }

  function toggleMuted() {
    setMuted(!muted);

    saveVolume({
      volume,
      muted: !muted,
    });
  }

  return {
    volume: muted ? 0 : volume,
    changeVolume,
    commitVolume,
    toggleMuted,
  };
}
