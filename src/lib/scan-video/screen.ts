import { FrameQueue } from "@/lib/scan-video/frame-queue";
import { createSampler, type SamplerKind } from "@/lib/scan-video/samplers";
import type {
  ScreenRelayRequest,
  ScreenWorkerRequest,
  ScreenWorkerResponse,
} from "@/lib/scan-video/screen-worker-types";
import {
  abortError,
  type FrameReader,
  placeUnseen,
} from "@/lib/scan-video/video";

const MIN_FRAME_RATE = 15;

type TrackProcessor = {
  readable: ReadableStream<VideoFrame>;
};

type TrackProcessorConstructor = new (init: {
  track: MediaStreamTrack;
}) => TrackProcessor;

type ReadScreenFramesOptions = {
  sampler: SamplerKind;
  onFrame: FrameReader;
  signal: AbortSignal;
  /** Ends the reading without failing it, as when sharing stops */
  stop: AbortSignal;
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

export function requestScreen(sampler: SamplerKind) {
  const frameRate = Math.max(
    MIN_FRAME_RATE,
    Math.round(1 / createSampler(sampler).interval),
  );

  return navigator.mediaDevices.getDisplayMedia({
    video: {
      frameRate: {
        ideal: frameRate,
        max: frameRate,
      },
      displaySurface: "window",
    },
    audio: false,
    selfBrowserSurface: "exclude",
  } as DisplayMediaStreamOptions);
}

/**
 * MediaStreamTrackProcessor (only in Chromium) works while the page is hidden
 * behind the game. In workers, as frames get lost while the page is busy.
 */
function readInWorker(
  { readable }: TrackProcessor,
  { sampler, onFrame, signal, stop }: ReadScreenFramesOptions,
) {
  const worker = new Worker(
    new URL("../../workers/screen-frames.ts", import.meta.url),
  );

  const relay = new Worker(
    new URL("../../workers/screen-relay.ts", import.meta.url),
  );

  const { port1, port2 } = new MessageChannel();

  function post(message: ScreenWorkerRequest, transfer: Transferable[] = []) {
    worker.postMessage(message, transfer);
  }

  function postToRelay(
    message: ScreenRelayRequest,
    transfer: Transferable[] = [],
  ) {
    relay.postMessage(message, transfer);
  }

  function onStop() {
    postToRelay({
      kind: "stop",
    });
  }

  let failure: unknown = null;

  return new Promise<void>((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<ScreenWorkerResponse>) => {
      switch (data.kind) {
        case "frame":
          onFrame(data.frame)
            .catch((error) => {
              failure ??= error;

              return undefined;
            })
            .then((page) =>
              post({
                kind: "scanned",
                id: data.id,
                page,
              }),
            );
          break;

        case "end":
          if (failure) {
            reject(failure);
          } else {
            resolve();
          }

          break;

        case "error":
          reject(new Error(data.error));
          break;
      }
    };

    function onError(event: ErrorEvent) {
      reject(new Error(event.message || "Reading failed"));
    }

    worker.onerror = onError;
    relay.onerror = onError;

    signal.addEventListener("abort", () => reject(abortError()));

    post(
      {
        kind: "start",
        port: port1,
        sampler,
      },
      [
        port1,
      ],
    );

    postToRelay(
      {
        kind: "start",
        frames: readable,
        port: port2,
      },
      [
        readable,
        port2,
      ],
    );

    if (stop.aborted) {
      onStop();
    } else {
      stop.addEventListener("abort", onStop);
    }
  }).finally(() => {
    stop.removeEventListener("abort", onStop);
    relay.terminate();
    worker.terminate();
  });
}

/** For other browsers. Only works while the page is visible. */
async function readFromVideo(
  stream: MediaStream,
  track: MediaStreamTrack,
  { sampler: kind, onFrame, signal, stop }: ReadScreenFramesOptions,
) {
  const sampler = createSampler(kind);
  const queue = new FrameQueue(sampler, onFrame);
  const video = document.createElement("video");

  const ended = new Promise<void>((resolve) => {
    if (track.readyState === "ended" || stop.aborted || signal.aborted) {
      resolve();

      return;
    }

    for (const [target, event] of [
      [
        track,
        "ended",
      ],
      [
        stop,
        "abort",
      ],
      [
        signal,
        "abort",
      ],
    ] as const) {
      target.addEventListener(event, () => resolve(), {
        once: true,
      });
    }
  });

  placeUnseen(video);
  video.srcObject = stream;

  try {
    await video.play();

    const start = performance.now();

    const timer = setInterval(() => {
      const { videoWidth: width, videoHeight: height } = video;

      if (
        video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
        width === 0
      ) {
        return;
      }

      const time = (performance.now() - start) / 1000;
      const grey = sampler.thumbnail(video, width, height);

      if (queue.accepts(sampler.decide(grey, time))) {
        queue.add({
          source: video,
          width,
          height,
          time,
          settled: sampler.accept(grey, time),
        });
      }
    }, sampler.interval * 1000);

    await ended;
    clearInterval(timer);
  } finally {
    video.pause();
    video.srcObject = null;
    video.remove();
  }

  await queue.finish();

  if (signal.aborted) {
    throw abortError();
  }
}

export async function readScreenFrames(
  stream: MediaStream,
  options: ReadScreenFramesOptions,
) {
  const [track] = stream.getVideoTracks();
  const Processor = trackProcessor();

  if (!track) {
    throw new Error("Nothing is shared");
  }

  try {
    if (Processor) {
      await readInWorker(
        new Processor({
          track,
        }),
        options,
      );
    } else {
      await readFromVideo(stream, track, options);
    }
  } finally {
    for (const shared of stream.getTracks()) {
      shared.stop();
    }
  }
}
