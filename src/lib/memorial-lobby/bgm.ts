import type { BgmManifest, BgmTrack } from "@/lib/game-data/contract";
import {
  fadeOut,
  type LobbyAudio,
  loadAudio,
  type PlayingAudio,
} from "@/lib/memorial-lobby/audio";
import { fetchOk } from "@/lib/memorial-lobby/load";
import { buildBgmManifestUrl, buildBgmUrl } from "@/lib/url";

// Just enough to stop without a click.
const BGM_STOP_FADE = 0.05;

// The game plays its music much quieter than its voices; the files are about
// equally loud.
export const BGM_LEVEL = 0.25;

let manifestPromise: Promise<BgmManifest> | null = null;

function fetchBgmManifest() {
  manifestPromise ??= fetchOk(buildBgmManifestUrl())
    .then((res) => res.json() as Promise<BgmManifest>)
    .catch((err) => {
      manifestPromise = null;
      throw err;
    });

  return manifestPromise;
}

export async function fetchBgmTrack(id: number): Promise<BgmTrack | null> {
  const { tracks } = await fetchBgmManifest();

  return tracks.find((track) => track.id === id) ?? null;
}

export async function fetchMemorialLobbyBgm(
  lobbyId: number,
): Promise<BgmTrack | null> {
  const manifest = await fetchBgmManifest();
  const id = manifest.memorialLobbies?.[lobbyId];

  if (id === undefined) {
    return null;
  }

  return fetchBgmTrack(id);
}

/**
 * Starts a BGM track on a loop the way the game does: from the start, then
 * over and over between the track's loop points. Web Audio rather than an
 * `<audio>` element, which can only loop the whole file.
 */
export function startBgm(
  output: AudioNode,
  track: BgmTrack,
  buffer: AudioBuffer,
): PlayingAudio {
  const { context } = output;

  const source = context.createBufferSource();
  const fade = context.createGain();

  source.buffer = buffer;
  source.loop = true;

  if (track.loop) {
    source.loopStart = track.loop.start;
    source.loopEnd = track.loop.end ?? buffer.duration;
  }

  source.connect(fade);
  fade.connect(output);

  // No fade-in: some tracks begin right on a note.
  fade.gain.value = track.volume * BGM_LEVEL;

  source.start();

  return {
    source,
    fade,
  };
}

export class BgmPlayer {
  private playing: PlayingAudio | null = null;

  constructor(private audio: LobbyAudio) {}

  async play(track: BgmTrack, signal: AbortSignal) {
    const { context, output } = this.audio;

    const buffer = await loadAudio(context, buildBgmUrl(track.name), signal);

    if (signal.aborted) {
      return;
    }

    this.stop();
    this.playing = startBgm(output, track, buffer);
  }

  stop() {
    if (!this.playing) {
      return;
    }

    fadeOut(this.playing, this.audio.context.currentTime, BGM_STOP_FADE);
    this.playing = null;
  }
}
