import type { StudentVoiceManifest } from "@/lib/game-data/contract";
import type {
  MemorialLobbyPlaybackLength,
  MemorialLobbySize,
} from "@/lib/memorial-lobby/renderer";
import type { LobbyVersion } from "@/lib/memorial-lobby/versions";
import type { LobbyTextLanguage, LobbyVoice } from "@/lib/memorial-lobby/voice";
import type { ResolvedMemorialLobbyVersion } from "@/lib/student-spine";

const DEFAULT_SETTINGS: LobbyVideoSettings = {
  size: null,
  fps: 60,
  loops: 1,
  audio: true,
  bubbles: true,
  voice: null,
  textLanguage: null,
};

export type LobbyVideoRequest = {
  studentId?: string;
  lobby: ResolvedMemorialLobbyVersion;
  lobbyIndex: number;
  lobbyCount: number;
  version: LobbyVersion | null;
  animation: string | null;
  playsTalks: boolean;
  playbackLengths: Record<LobbyVoice, MemorialLobbyPlaybackLength>;
  nativeSize: MemorialLobbySize | null;
  manifest: StudentVoiceManifest | null;
  hasAudio: boolean;
  defaultVoice: LobbyVoice;
  defaultTextLanguage: LobbyTextLanguage;
};

// `null` follows the lobby.
export type LobbyVideoSettings = {
  size: string | null;
  fps: number;
  loops: number | "";
  audio: boolean;
  bubbles: boolean;
  voice: LobbyVoice | null;
  textLanguage: LobbyTextLanguage | null;
};

export type LobbyVideoOutcome =
  | "done"
  | "error"
  | "unsupported"
  | "audioUnsupported";

type LobbyVideoState = {
  request: LobbyVideoRequest | null;
  open: boolean;
  settings: LobbyVideoSettings;
  progress: number | null;
  outcome: LobbyVideoOutcome | null;
};

// Kept outside of React, so a render goes on when the page or its language
// changes, which mounts the layout again.
let state: LobbyVideoState = {
  request: null,
  open: false,
  settings: DEFAULT_SETTINGS,
  progress: null,
  outcome: null,
};

let controller: AbortController | null = null;

const listeners = new Set<() => void>();

function update(patch: Partial<LobbyVideoState>) {
  state = {
    ...state,
    ...patch,
  };

  for (const listener of listeners) {
    listener();
  }
}

export function subscribeLobbyVideo(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function getLobbyVideo() {
  return state;
}

export function openLobbyVideo(request: LobbyVideoRequest) {
  if (state.progress !== null) {
    showLobbyVideo();
    return;
  }

  update({
    request,
    open: true,
    settings:
      request.studentId === state.request?.studentId
        ? state.settings
        : DEFAULT_SETTINGS,
  });
}

export function showLobbyVideo() {
  update({
    open: true,
  });
}

export function hideLobbyVideo() {
  if (state.open) {
    update({
      open: false,
    });
  }
}

export function changeLobbyVideoSettings(
  settings: Partial<LobbyVideoSettings>,
) {
  update({
    settings: {
      ...state.settings,
      ...settings,
    },
  });
}

export function startLobbyVideo() {
  if (state.progress !== null) {
    return null;
  }

  controller = new AbortController();

  update({
    progress: 0,
  });

  return controller.signal;
}

export function reportLobbyVideoProgress(
  signal: AbortSignal,
  progress: number,
) {
  const rounded = Math.floor(progress * 100) / 100;

  if (signal === controller?.signal && rounded !== state.progress) {
    update({
      progress: rounded,
    });
  }
}

export function endLobbyVideo(signal: AbortSignal, outcome: LobbyVideoOutcome) {
  if (signal === controller?.signal) {
    controller = null;

    update({
      open: outcome !== "done" && state.open,
      progress: null,
      outcome,
    });
  }
}

export function clearLobbyVideoOutcome() {
  update({
    outcome: null,
  });
}

export function cancelLobbyVideo() {
  controller?.abort();
  controller = null;

  update({
    open: false,
    progress: null,
  });
}
