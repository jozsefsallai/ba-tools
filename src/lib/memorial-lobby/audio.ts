import { fetchOk } from "@/lib/memorial-lobby/load";

const VOLUME_SMOOTHING_SECONDS = 0.04;

const CLOSE_DELAY_MS = 500;

export type PlayingAudio = {
  source: AudioBufferSourceNode;
  fade: GainNode;
};

export class LobbyAudio {
  readonly context: AudioContext;
  readonly output: GainNode;
  private destroyed = false;

  /** Create it in a click handler, or browsers keep it suspended. */
  constructor(volume: number) {
    this.context = new AudioContext();
    this.output = this.context.createGain();
    this.output.gain.value = volume;
    this.output.connect(this.context.destination);
    this.resume();
  }

  setVolume(volume: number) {
    this.output.gain.setTargetAtTime(
      volume,
      this.context.currentTime,
      VOLUME_SMOOTHING_SECONDS,
    );

    this.resume();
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

    setTimeout(() => {
      this.context.close().catch(() => {});
    }, CLOSE_DELAY_MS);
  }

  /** Calls and other apps can suspend the audio without hiding the page. */
  resume() {
    if (this.context.state !== "running") {
      this.context.resume().catch(() => {});
    }
  }
}

export function ramp(
  param: AudioParam,
  from: number,
  to: number,
  start: number,
  seconds: number,
) {
  param.cancelScheduledValues(start);
  param.setValueAtTime(from, start);
  param.linearRampToValueAtTime(to, start + seconds);
}

export function fadeOut(
  { source, fade }: PlayingAudio,
  now: number,
  seconds: number,
) {
  ramp(fade.gain, fade.gain.value, 0, now, seconds);
  source.stop(now + seconds);
}

export async function loadAudio(
  context: BaseAudioContext,
  url: string,
  signal?: AbortSignal,
) {
  const res = await fetchOk(url, signal);
  const data = await res.arrayBuffer();

  signal?.throwIfAborted();

  return context.decodeAudioData(data);
}
