import type { FrameQueue } from "@/lib/scan-video/frame-queue";
import type { VideoSampler } from "@/lib/scan-video/video";

const SETTLE_DELAY = 300;

// Captured frames come a bit unevenly, in seconds
const EARLY_FRAME = 0.01;

// Frames kept while the page moves. Quick changes are over after two or three
const MAX_HELD = 6;

type HeldFrame = {
  frame: VideoFrame;
  grey: Uint8Array;
  time: number;
};

/**
 * Captures send no frames while nothing changes, so the last frame of a moving page
 * is held, and read when none follows. Earlier ones are only read if they show a
 * page of their own.
 */
export async function readTrackFrames(
  frames: ReadableStream<VideoFrame>,
  sampler: VideoSampler,
  queue: FrameQueue,
) {
  const reader = frames.getReader();

  let held: HeldFrame[] = [];
  let settle: ReturnType<typeof setTimeout> | undefined;
  let start: number | null = null;
  let lastSample = Number.NEGATIVE_INFINITY;

  function add({ frame, time }: HeldFrame, settled: boolean) {
    queue.add({
      source: frame,
      width: frame.displayWidth,
      height: frame.displayHeight,
      time,
      settled,
      release: () => frame.close(),
    });
  }

  function read(current: HeldFrame) {
    add(current, sampler.accept(current.grey, current.time));
  }

  function hold(current: HeldFrame) {
    // A sampler that never asks for the others only needs the last one
    if (held.length === (sampler.isPassedPage ? MAX_HELD : 1)) {
      held.shift()?.frame.close();
    }

    held.push(current);
    settle = setTimeout(readSettled, SETTLE_DELAY);
  }

  function readSettled() {
    if (queue.isFull) {
      settle = setTimeout(readSettled, SETTLE_DELAY);

      return;
    }

    settle = undefined;

    const last = held.pop();

    if (last) {
      read(last);
    }
  }

  function stopSettling() {
    clearTimeout(settle);
    settle = undefined;
  }

  function readUnsettled() {
    const last = settle === undefined ? undefined : held.pop();

    stopSettling();

    if (last) {
      add(last, false);
    }
  }

  function releaseHeld() {
    for (const current of held) {
      if (sampler.isPassedPage?.(current.grey) && !queue.isFull) {
        add(current, false);
      } else {
        current.frame.close();
      }
    }

    held = [];
  }

  try {
    while (true) {
      const { value: frame, done } = await reader.read();

      if (done) {
        break;
      }

      start ??= frame.timestamp;

      const time = (frame.timestamp - start) / 1_000_000;

      if (time - lastSample < sampler.interval - EARLY_FRAME) {
        frame.close();
        continue;
      }

      lastSample = time;

      const grey = sampler.thumbnail(
        frame,
        frame.displayWidth,
        frame.displayHeight,
      );

      const decision = sampler.decide(grey, time);

      const current = {
        frame,
        grey,
        time,
      };

      stopSettling();

      if (decision !== "moving") {
        releaseHeld();
      }

      if (queue.accepts(decision)) {
        read(current);
      } else if (decision === "unchanged" || decision === "repeat") {
        frame.close();
      } else {
        hold(current);
      }
    }

    readUnsettled();
    releaseHeld();
  } finally {
    stopSettling();

    for (const { frame } of held) {
      frame.close();
    }
  }
}
