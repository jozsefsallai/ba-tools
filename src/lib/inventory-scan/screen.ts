import {
  abortError,
  FrameSampler,
  frameBitmap,
  MAX_PENDING,
  placeUnseen,
  SAMPLE_INTERVAL,
} from "@/lib/inventory-scan/video";

const SETTLE_DELAY = 300;

type TrackProcessor = {
  readable: ReadableStream<VideoFrame>;
};

type TrackProcessorConstructor = new (init: {
  track: MediaStreamTrack;
}) => TrackProcessor;

type ReadScreenFramesOptions = {
  onFrame: (frame: ImageBitmap, time: number) => Promise<void>;
  signal: AbortSignal;
  /** Ends the reading without failing it, as when sharing stops */
  stop: AbortSignal;
};

/** A frame passed over while the list moved, read if no newer one comes. */
type HeldFrame = {
  frame: VideoFrame;
  grey: Uint8Array;
  time: number;
};

function trackProcessor() {
  return (
    globalThis as {
      MediaStreamTrackProcessor?: TrackProcessorConstructor;
    }
  ).MediaStreamTrackProcessor;
}

export function canShareScreen() {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getDisplayMedia === "function"
  );
}

export function readsInBackground() {
  return trackProcessor() !== undefined;
}

export function requestScreen() {
  return navigator.mediaDevices.getDisplayMedia({
    video: {
      frameRate: {
        ideal: 10,
        max: 15,
      },
      displaySurface: "window",
    },
    audio: false,
    selfBrowserSurface: "exclude",
  } as DisplayMediaStreamOptions);
}

export async function readScreenFrames(
  stream: MediaStream,
  { onFrame, signal, stop }: ReadScreenFramesOptions,
) {
  const [track] = stream.getVideoTracks();

  if (!track) {
    throw new Error("Nothing is shared");
  }

  const sampler = new FrameSampler();
  const pending = new Set<Promise<void>>();
  let failure: unknown = null;

  function busy() {
    return pending.size >= MAX_PENDING;
  }

  function read(
    source: ImageBitmapSource,
    width: number,
    height: number,
    time: number,
    release?: () => void,
  ) {
    const job = frameBitmap(source, width, height)
      .finally(release)
      .then((bitmap) => onFrame(bitmap, time))
      .catch((error) => {
        failure ??= error;
      })
      .finally(() => {
        pending.delete(job);
      });

    pending.add(job);
  }

  const ended = new Promise<void>((resolve) => {
    if (track.readyState === "ended" || stop.aborted || signal.aborted) {
      resolve();

      return;
    }

    track.addEventListener("ended", () => resolve(), {
      once: true,
    });

    stop.addEventListener("abort", () => resolve(), {
      once: true,
    });

    signal.addEventListener("abort", () => resolve(), {
      once: true,
    });
  });

  // Chromium's MediaStreamTrackProcessor keeps delivering frames while the page
  // is hidden behind the game. Captures send no frames while nothing changes,
  // so a frame passed over while the list moved is held until none follows
  async function readTrack(processor: TrackProcessor) {
    const reader = processor.readable.getReader();

    void ended.then(() => reader.cancel().catch(() => {}));

    let held: HeldFrame | null = null;
    let settle: ReturnType<typeof setTimeout> | undefined;
    let start: number | null = null;
    let lastSample = Number.NEGATIVE_INFINITY;

    function readHeld(force = false) {
      settle = undefined;

      if (!held) {
        return;
      }

      if (busy() && !force) {
        settle = setTimeout(readHeld, SETTLE_DELAY);

        return;
      }

      const { frame, grey, time } = held;

      held = null;
      sampler.accept(grey, time);

      read(frame, frame.displayWidth, frame.displayHeight, time, () =>
        frame.close(),
      );
    }

    function dropHeld() {
      clearTimeout(settle);
      held?.frame.close();
      held = null;
    }

    try {
      while (true) {
        const { value: frame, done } = await reader.read();

        if (done) {
          break;
        }

        start ??= frame.timestamp;

        const time = (frame.timestamp - start) / 1_000_000;

        if (time - lastSample < SAMPLE_INTERVAL || signal.aborted) {
          frame.close();
          continue;
        }

        lastSample = time;

        const grey = sampler.thumbnail(frame);
        const decision = sampler.decide(grey, time);

        dropHeld();

        if (decision === "unchanged") {
          frame.close();
        } else if (decision === "read" && !busy()) {
          sampler.accept(grey, time);

          read(frame, frame.displayWidth, frame.displayHeight, time, () =>
            frame.close(),
          );
        } else {
          held = {
            frame,
            grey,
            time,
          };

          settle = setTimeout(readHeld, SETTLE_DELAY);
        }
      }

      if (!signal.aborted) {
        clearTimeout(settle);
        readHeld(true);
      }
    } finally {
      dropHeld();
    }
  }

  // Elsewhere the stream plays in a hidden video, looked at on a timer, which
  // only works while the page is visible
  async function readVideo() {
    const video = document.createElement("video");

    placeUnseen(video);
    video.srcObject = stream;

    try {
      await video.play();

      const start = performance.now();

      const timer = setInterval(() => {
        if (
          video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
          video.videoWidth === 0 ||
          busy()
        ) {
          return;
        }

        const time = (performance.now() - start) / 1000;
        const grey = sampler.thumbnail(video);

        if (sampler.decide(grey, time) === "read") {
          sampler.accept(grey, time);
          read(video, video.videoWidth, video.videoHeight, time);
        }
      }, SAMPLE_INTERVAL * 1000);

      await ended;
      clearInterval(timer);
    } finally {
      video.pause();
      video.srcObject = null;
      video.remove();
    }
  }

  const Processor = trackProcessor();

  try {
    if (Processor) {
      await readTrack(
        new Processor({
          track,
        }),
      );
    } else {
      await readVideo();
    }

    await Promise.all(pending);

    if (signal.aborted) {
      throw abortError();
    }

    if (failure) {
      throw failure;
    }
  } finally {
    for (const shared of stream.getTracks()) {
      shared.stop();
    }
  }
}
