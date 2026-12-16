import type { BgmTrack } from "@/lib/game-data/contract";
import { fadeOut, loadAudio, ramp } from "@/lib/memorial-lobby/audio";
import {
  BGM_LEVEL,
  fetchMemorialLobbyBgm,
  startBgm,
} from "@/lib/memorial-lobby/bgm";
import { VOICE_FADE } from "@/lib/memorial-lobby/voice";
import { buildBgmUrl } from "@/lib/url";

export const SOUNDTRACK_FORMAT = {
  numberOfChannels: 2,
  sampleRate: 48_000,
};

// Voice lines go up to full scale, so without this, music under them clips.
const OUTPUT_LEVEL = 1 / (1 + BGM_LEVEL);

const END_FADE = 0.4;

type VoiceCue = {
  buffer: Promise<AudioBuffer>;
  startsAt: number;
  silencedAt: number | null;
};

export class Soundtrack {
  error: unknown = null;

  private bgm: {
    track: BgmTrack;
    buffer: AudioBuffer;
  } | null = null;

  private cues: VoiceCue[] = [];
  private buffers = new Map<string, Promise<AudioBuffer>>();

  private decoder = new OfflineAudioContext({
    ...SOUNDTRACK_FORMAT,
    length: 1,
  });

  constructor(private signal?: AbortSignal) {}

  async loadBgm(lobbyId: number) {
    const track = await fetchMemorialLobbyBgm(lobbyId);

    if (track) {
      this.bgm = {
        track,
        buffer: await loadAudio(
          this.decoder,
          buildBgmUrl(track.name),
          this.signal,
        ),
      };
    }
  }

  playLine(url: string, time: number) {
    const buffer =
      this.buffers.get(url) ?? loadAudio(this.decoder, url, this.signal);

    buffer.catch((err) => {
      this.error ??= err;
    });

    this.buffers.set(url, buffer);

    this.cues.push({
      buffer,
      startsAt: time,
      silencedAt: null,
    });
  }

  silence(time: number) {
    for (const cue of this.cues) {
      cue.silencedAt ??= time;
    }
  }

  async mix(seconds: number) {
    const context = new OfflineAudioContext({
      ...SOUNDTRACK_FORMAT,
      length: Math.ceil(seconds * SOUNDTRACK_FORMAT.sampleRate),
    });

    const output = context.createGain();
    output.gain.value = OUTPUT_LEVEL;
    output.connect(context.destination);

    if (this.bgm) {
      startBgm(output, this.bgm.track, this.bgm.buffer);
    }

    for (const { buffer, startsAt, silencedAt } of this.cues) {
      const source = context.createBufferSource();
      const fade = context.createGain();

      source.buffer = await buffer;
      source.connect(fade);
      fade.connect(output);
      source.start(startsAt);

      if (silencedAt !== null) {
        fadeOut(
          {
            source,
            fade,
          },
          silencedAt,
          VOICE_FADE,
        );
      }
    }

    const fadeSeconds = Math.min(END_FADE, seconds);

    ramp(output.gain, OUTPUT_LEVEL, 0, seconds - fadeSeconds, fadeSeconds);

    return context.startRendering();
  }
}
