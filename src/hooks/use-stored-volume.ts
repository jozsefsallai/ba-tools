import { useEffect, useRef, useState } from "react";
import type { Storage } from "@/lib/storage";

const DEFAULT_VOLUME = 0.75;

export type SavedVolume = {
  volume: number;
  muted: boolean;
};

function isValidVolume(saved: SavedVolume | null) {
  return (
    typeof saved?.volume === "number" &&
    saved.volume > 0 &&
    saved.volume <= 1 &&
    typeof saved.muted === "boolean"
  );
}

function readVolume(storage: Storage<SavedVolume>) {
  try {
    const saved = storage.get();

    return isValidVolume(saved) ? saved : null;
  } catch {
    return null;
  }
}

function saveVolume(storage: Storage<SavedVolume>, volume: SavedVolume) {
  try {
    storage.set(volume);
  } catch {}
}

/** `storage` has to stay the same between renders. */
export function useStoredVolume(storage: Storage<SavedVolume>) {
  const [volume, setVolume] = useState(DEFAULT_VOLUME);
  const [muted, setMuted] = useState(false);

  // What unmuting goes back to after the slider was dragged down to 0.
  const settledVolumeRef = useRef(DEFAULT_VOLUME);

  useEffect(() => {
    const saved = readVolume(storage);

    if (saved) {
      settledVolumeRef.current = saved.volume;
      setVolume(saved.volume);
      setMuted(saved.muted);
    }
  }, [
    storage,
  ]);

  function changeVolume(next: number) {
    setVolume(next > 0 ? next : settledVolumeRef.current);
    setMuted(next === 0);
  }

  function commitVolume(next: number) {
    if (next > 0) {
      settledVolumeRef.current = next;
    }

    saveVolume(storage, {
      volume: settledVolumeRef.current,
      muted: next === 0,
    });
  }

  function toggleMuted() {
    setMuted(!muted);

    saveVolume(storage, {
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
