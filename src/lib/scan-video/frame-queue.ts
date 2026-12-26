import {
  type FrameDecision,
  type FrameReader,
  frameBitmap,
  MAX_PENDING,
  packFrame,
  type VideoSampler,
} from "@/lib/scan-video/video";

// A shared screen can't be paused while the scanner catches up. From this many
// waiting frames on, those that only confirm others are left out
const MANY_WAITING = 40;

// From this many on, all new ones are, to not run out of memory
const MAX_WAITING = 400;

type QueuedFrame = {
  source: ImageBitmapSource;
  width: number;
  height: number;
  time: number;
  settled: boolean;
  release?: () => void;
};

export class FrameQueue {
  private pending = new Set<Promise<void>>();
  private failure: unknown = null;

  constructor(
    private sampler: VideoSampler,
    private onFrame: FrameReader,
  ) {}

  get isFull() {
    return this.pending.size >= MAX_WAITING;
  }

  accepts(decision: FrameDecision) {
    if (this.isFull) {
      return false;
    }

    return (
      decision === "read" ||
      (decision === "repeat" && this.pending.size < MANY_WAITING)
    );
  }

  add(frame: QueuedFrame) {
    const job = this.read(frame)
      .catch((error) => {
        this.failure ??= error;
      })
      .finally(() => {
        this.pending.delete(job);
      });

    this.pending.add(job);
  }

  private async read({
    source,
    width,
    height,
    time,
    settled,
    release,
  }: QueuedFrame) {
    const isWaiting = this.pending.size >= MAX_PENDING;
    const bitmap = await frameBitmap(source, width, height).finally(release);

    const page = await this.onFrame({
      image: isWaiting ? await packFrame(bitmap) : bitmap,
      time,
      settled,
    });

    if (page) {
      this.sampler.follow?.(page);
    }
  }

  async finish() {
    await Promise.all(this.pending);

    if (this.failure) {
      throw this.failure;
    }
  }
}
