import { useEffect, useState } from "react";
import type { LobbyVoice } from "@/lib/memorial-lobby/voice";
import { Storage } from "@/lib/storage";

const SETTINGS_STORAGE = new Storage<VoiceSettings>("memorial-lobby-voice");

const DEFAULT_SETTINGS: VoiceSettings = {
  voice: "jp",
  clickToTalk: true,
};

type VoiceSettings = {
  voice: LobbyVoice;
  clickToTalk: boolean;
};

function readSettings(): VoiceSettings {
  try {
    const saved = SETTINGS_STORAGE.get();

    return {
      voice: saved?.voice === "kr" ? "kr" : "jp",
      clickToTalk: saved?.clickToTalk !== false,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function useVoiceSettings() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  useEffect(() => {
    setSettings(readSettings());
  }, []);

  function changeSettings(changes: Partial<VoiceSettings>) {
    const next = {
      ...settings,
      ...changes,
    };

    setSettings(next);

    try {
      SETTINGS_STORAGE.set(next);
    } catch {
      // The settings just aren't remembered.
    }
  }

  return {
    ...settings,
    changeSettings,
  };
}
