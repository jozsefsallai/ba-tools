import type { BgmManifest, BgmTrack } from "@/lib/game-data/contract";
import { fetchOk } from "@/lib/memorial-lobby/load";
import { buildBgmManifestUrl, buildBgmUrl } from "@/lib/url";

const FADE_SECONDS = 0.4;

/** Time constant that keeps volume changes from clicking. */
const VOLUME_SMOOTHING_SECONDS = 0.04;

type Playing = {
  source: AudioBufferSourceNode;
  fade: GainNode;
};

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

export async function fetchMemorialLobbyBgm(
  lobbyId: number,
): Promise<BgmTrack | null> {
  const manifest = await fetchBgmManifest();
  const id = manifest.memorialLobbies?.[lobbyId];

  if (id === undefined) {
    return null;
  }

  return manifest.tracks.find((track) => track.id === id) ?? null;
}

function ramp(param: AudioParam, from: number, to: number, start: number) {
  param.cancelScheduledValues(start);
  param.setValueAtTime(from, start);
  param.linearRampToValueAtTime(to, start + FADE_SECONDS);
}

/**
 * Plays a BGM track on a loop the way the game does: from the start, then
 * over and over between the track's loop points. Web Audio rather than an
 * `<audio>` element, which can only loop the whole file.
 */
export class BgmPlayer {
  private context: AudioContext;
  private master: GainNode;
  private playing: Playing | null = null;
  private destroyed = false;

  /** Create it in a click handler, or browsers keep it suspended. */
  constructor(volume: number) {
    this.context = new AudioContext();
    this.master = this.context.createGain();
    this.master.gain.value = volume;
    this.master.connect(this.context.destination);
    this.resume();
  }

  async play(track: BgmTrack, signal: AbortSignal) {
    const res = await fetchOk(buildBgmUrl(track.name), signal);
    const data = await res.arrayBuffer();

    if (signal.aborted || this.destroyed) {
      return;
    }

    const buffer = await this.context.decodeAudioData(data);

    if (signal.aborted || this.destroyed) {
      return;
    }

    this.stop();

    const source = this.context.createBufferSource();
    const fade = this.context.createGain();

    source.buffer = buffer;
    source.loop = true;

    if (track.loop) {
      source.loopStart = track.loop.start;
      source.loopEnd = track.loop.end ?? buffer.duration;
    }

    source.connect(fade);
    fade.connect(this.master);

    // The ramp only shows in `value` once audio renders, and `stop` may read it
    // before that (while suspended, for one).
    fade.gain.value = 0;

    ramp(fade.gain, 0, track.volume, this.context.currentTime);
    source.start();

    this.playing = {
      source,
      fade,
    };
  }

  stop() {
    if (!this.playing) {
      return;
    }

    const { source, fade } = this.playing;
    const now = this.context.currentTime;

    this.playing = null;

    ramp(fade.gain, fade.gain.value, 0, now);
    source.stop(now + FADE_SECONDS);
  }

  setVolume(volume: number) {
    this.master.gain.setTargetAtTime(
      volume,
      this.context.currentTime,
      VOLUME_SMOOTHING_SECONDS,
    );

    // Calls and other apps can suspend the audio without hiding the page.
    if (this.context.state !== "running") {
      this.resume();
    }
  }

  setSuspended(suspended: boolean) {
    if (this.destroyed) {
      return;
    }

    if (suspended) {
      this.context.suspend().catch(() => {});
    } else {
      this.resume();
    }
  }

  destroy() {
    if (this.destroyed) {
      return;
    }

    this.destroyed = true;
    this.stop();

    const context = this.context;

    setTimeout(() => {
      context.close().catch(() => {});
    }, FADE_SECONDS * 1000);
  }

  private resume() {
    this.context.resume().catch(() => {});
  }
}
