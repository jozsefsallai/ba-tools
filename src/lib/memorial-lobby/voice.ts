import type {
  MemorialLobbyTalk,
  StudentVoiceLine,
  StudentVoiceManifest,
  VoiceAudioFolder,
  VoiceTranscript,
} from "@/lib/game-data/contract";
import {
  fadeOut,
  type LobbyAudio,
  loadAudio,
  type PlayingAudio,
} from "@/lib/memorial-lobby/audio";
import { fetchOk } from "@/lib/memorial-lobby/load";
import type {
  MemorialLobbySubtitle,
  MemorialLobbyTalkTiming,
} from "@/lib/memorial-lobby/renderer";
import { buildVoiceLineUrl, buildVoiceManifestUrl } from "@/lib/url";

export const VOICE_FADE = 0.15;

export const LOBBY_VOICES = [
  "jp",
  "kr",
] as const;

export const LOBBY_TEXT_LANGUAGES = [
  "en",
  "jp",
] as const;

const LOBBY_LINE_RE = /_memoriallobby_/;

// Played by the intros that have a voice; it belongs to no talk.
const INTRO_LINE_RE = /_memoriallobby_0(_|$)/;

export type LobbyVoice = (typeof LOBBY_VOICES)[number];

export type LobbyTextLanguage = (typeof LOBBY_TEXT_LANGUAGES)[number];

export type LobbySubtitle = {
  text: string;
  language: LobbyTextLanguage;
  think: boolean;
};

const manifests = new Map<string, Promise<StudentVoiceManifest>>();

export function fetchVoiceManifest(studentId: string) {
  const known = manifests.get(studentId);

  if (known) {
    return known;
  }

  const manifest = fetchOk(buildVoiceManifestUrl(studentId))
    .then((res) => res.json() as Promise<StudentVoiceManifest>)
    .catch((err) => {
      manifests.delete(studentId);
      throw err;
    });

  manifests.set(studentId, manifest);

  return manifest;
}

export function hasKoreanVoice({ lines }: StudentVoiceManifest) {
  return lines.some(
    ({ name, audio }) => LOBBY_LINE_RE.test(name) && audio.includes("kr"),
  );
}

export function voiceFolder(
  { audio }: StudentVoiceLine,
  voice: LobbyVoice,
  isGlobalLobby: boolean,
): VoiceAudioFolder | null {
  const preferred: VoiceAudioFolder[] = [
    ...(voice === "kr"
      ? [
          "kr" as const,
        ]
      : []),
    ...(isGlobalLobby
      ? [
          "jp-global" as const,
        ]
      : []),
    "jp",
  ];

  return preferred.find((folder) => audio.includes(folder)) ?? null;
}

export function voiceLineUrl(
  manifest: StudentVoiceManifest,
  studentId: string,
  name: string,
  voice: LobbyVoice,
  isGlobalLobby: boolean,
) {
  const line = manifest.lines.find((l) => l.name === name);
  const folder = line && voiceFolder(line, voice, isGlobalLobby);

  return folder ? buildVoiceLineUrl(folder, studentId, name) : null;
}

export function talkLineNames(
  manifest: StudentVoiceManifest,
  talk: MemorialLobbyTalk | undefined,
) {
  return (
    talk?.lines ??
    manifest.lines.map((l) => l.name).filter((name) => INTRO_LINE_RE.test(name))
  );
}

export function talkTimings(
  { talks }: StudentVoiceManifest,
  globalTiming: boolean,
): MemorialLobbyTalkTiming[] {
  return talks.map(({ group, subtitles }) => ({
    group,
    subtitles: subtitles.map(
      ({ duration, durationKr }) =>
        ((globalTiming ? durationKr : null) ?? duration) / 1000,
    ),
  }));
}

function subtitleText(
  text: VoiceTranscript,
  language: LobbyTextLanguage,
): Pick<LobbySubtitle, "text" | "language"> {
  const translated = text[language];

  return translated
    ? {
        text: translated,
        language,
      }
    : {
        text: text.jp ?? "",
        language: "jp",
      };
}

export function findSubtitle(
  { talks }: StudentVoiceManifest,
  { talk, index }: MemorialLobbySubtitle,
  language: LobbyTextLanguage,
): LobbySubtitle | null {
  const subtitle = talks.find((t) => t.group === talk)?.subtitles[index];

  return subtitle
    ? {
        ...subtitleText(subtitle.text, language),
        think: !!subtitle.think,
      }
    : null;
}

export function subtitleLanguages(
  { talks }: StudentVoiceManifest,
  language: LobbyTextLanguage,
) {
  return new Set(
    talks.flatMap(({ subtitles }) =>
      subtitles.map(({ text }) => subtitleText(text, language).language),
    ),
  );
}

export class VoicePlayer {
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private playing = new Set<PlayingAudio>();

  private generation = 0;

  constructor(private audio: LobbyAudio) {}

  preload(urls: string[]) {
    for (const url of this.buffers.keys()) {
      if (!urls.includes(url)) {
        this.buffers.delete(url);
      }
    }

    for (const url of urls) {
      this.load(url).catch(() => {
        // Playing it tries again, and reports it.
      });
    }
  }

  async play(url: string) {
    const { context, output } = this.audio;
    const { generation } = this;
    const requestedAt = context.currentTime;

    this.audio.resume();

    const buffer = await this.load(url);
    const offset = context.currentTime - requestedAt;

    if (generation !== this.generation || offset >= buffer.duration) {
      return;
    }

    const source = context.createBufferSource();
    const fade = context.createGain();

    const playing = {
      source,
      fade,
    };

    source.buffer = buffer;
    source.connect(fade);
    fade.connect(output);
    source.onended = () => this.playing.delete(playing);
    source.start(0, offset);

    this.playing.add(playing);
  }

  stop() {
    const now = this.audio.context.currentTime;

    this.generation += 1;

    for (const playing of this.playing) {
      fadeOut(playing, now, VOICE_FADE);
    }

    this.playing.clear();
  }

  private load(url: string) {
    const known = this.buffers.get(url);

    if (known) {
      return known;
    }

    const buffer: Promise<AudioBuffer> = loadAudio(
      this.audio.context,
      url,
    ).catch((err) => {
      // It may have been forgotten and loaded again since.
      if (this.buffers.get(url) === buffer) {
        this.buffers.delete(url);
      }

      throw err;
    });

    this.buffers.set(url, buffer);

    return buffer;
  }
}
