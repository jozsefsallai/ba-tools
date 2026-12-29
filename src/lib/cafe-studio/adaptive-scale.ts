import { MathUtils } from "three";

const WINDOW_FRAMES = 20;

// Loading and garbage collection make single frames slow, whatever the resolution
const IGNORED_FRAMES = 4;
const MAX_FRAME_MS = 250;

const SLOW_MS = 22;
const FAST_MS = 17.5;

const TARGET_MS = 1000 / 60;

const STEP = 0.85;
const LARGEST_STEP = 0.6;
const MIN_SCALE = 0.6;

const MIN_GAIN = 0.15;

const FAST_WINDOWS_TO_RAISE = 6;
const MAX_FAST_WINDOWS = 96;

function typicalFrame(frames: number[]) {
  const usual = frames.toSorted((a, b) => a - b).slice(0, -IGNORED_FRAMES);

  return usual.reduce((sum, ms) => sum + ms, 0) / usual.length;
}

/** The number of pixels grows with the square of the resolution. */
function stepFor(ms: number) {
  return MathUtils.clamp(Math.sqrt(TARGET_MS / ms), LARGEST_STEP, STEP);
}

/**
 * Frames can also be slow for reasons that fewer pixels don't help with, like a phone that saves
 * power by drawing 30 a second. If the lowest resolution isn't faster, the full one comes back.
 */
export class AdaptiveScale {
  private current = 1;
  private frames: number[] = [];
  private fullMs = 0;
  private fastWindows = 0;
  private patience = FAST_WINDOWS_TO_RAISE;
  private hasRaised = false;
  private isUseless = false;

  get scale() {
    return this.current;
  }

  add(frameMs: number) {
    if (this.isUseless || frameMs > MAX_FRAME_MS) {
      return;
    }

    this.frames.push(frameMs);

    if (this.frames.length === WINDOW_FRAMES) {
      this.judge(typicalFrame(this.frames));
      this.frames = [];
    }
  }

  retry() {
    this.isUseless = false;
    this.frames = [];
  }

  private judge(ms: number) {
    if (ms > SLOW_MS) {
      this.lower(ms);
    } else if (ms < FAST_MS && this.current < 1) {
      this.fastWindows++;

      if (this.fastWindows >= this.patience) {
        this.raise();
      }
    } else {
      this.fastWindows = 0;
    }
  }

  private lower(ms: number) {
    this.fastWindows = 0;

    if (this.current === 1) {
      this.fullMs = ms;
    }

    if (this.hasRaised) {
      this.hasRaised = false;
      this.patience = Math.min(MAX_FAST_WINDOWS, this.patience * 2);
    }

    if (this.current > MIN_SCALE) {
      this.current = Math.max(MIN_SCALE, this.current * stepFor(ms));
    } else if (ms > this.fullMs * (1 - MIN_GAIN)) {
      this.current = 1;
      this.isUseless = true;
    }
  }

  private raise() {
    this.fastWindows = 0;
    this.hasRaised = true;
    this.current = Math.min(1, this.current / STEP);
  }
}
