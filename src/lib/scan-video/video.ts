/**
 * Reads the frames of a screen recording that a sampler picks.
 *
 * Recordings are played, which is much faster than seeking frame by frame. The
 * browser skips frames when it's busy, though, so stretches it skipped are
 * gone back to afterwards by seeking. A shared screen can't be gone back to, so
 * a frame passed over while the list moved is read once the list stops.
 */

import type { RosterScreenshotScan } from "@/lib/roster-scan/types";

// How often frames of a list are looked at, in seconds
const SAMPLE_INTERVAL = 1 / 8;

// Longest time between scanned frames while the list keeps moving. A fast
// swipe on a phone moves the list by more than a screen in half a second
const MAX_GAP = 0.25;

// Mean difference of the small grey frames, in levels out of 255
const STILL = 1.5;
const CHANGED = 3;

const THUMB_WIDTH = 64;
const THUMB_HEIGHT = 40;

// Larger frames are shrunk, as screenshots are
const MAX_WIDTH = 2400;

// Frames waiting to be scanned before the video is paused
export const MAX_PENDING = 8;

const PACKED_QUALITY = 0.92;

const PLAYBACK_RATE = 4;

const MIN_PLAYBACK_RATE = 0.5;

// Phones record frames unevenly, and without this, every second one would be skipped
const EARLY_FRAME = 0.008;

// Has to be less than the time between frames, which is 0.033 in most recordings
const LATE_FRAME = 0.025;

// In seconds of the video, times the misses so far
const SPEED_UP_AFTER = 2;

const MAX_REPLAYS = 3;

// Seeking to the exact time of a frame can show the one before it
const SEEK_MARGIN = 0.005;

// How long a video may take to show its first frame before it's given up on
const LOAD_TIMEOUT = 15_000;

/** A small grey copy of a frame, which frames are compared by. */
export type Thumbnail = Uint8Array;

/** A "repeat" would only confirm an earlier frame. A "moving" one may still change. */
export type FrameDecision = "read" | "repeat" | "moving" | "unchanged";

export type FoundPage = Pick<
  RosterScreenshotScan,
  "width" | "height" | "regions"
>;

export type PickedFrame = {
  /** A file when many frames wait to be scanned */
  image: ImageBitmap | Blob;
  /** Seconds into the video */
  time: number;
  /** False when it can show two pages at once */
  settled: boolean;
};

/** Takes over the frame. Resolves once it was scanned, with the page found in it. */
export type FrameReader = (
  frame: PickedFrame,
) => Promise<FoundPage | undefined>;

export type VideoSampler = {
  /** In seconds of the video */
  interval: number;
  playbackRate: number;
  thumbnail: (
    source: CanvasImageSource,
    width: number,
    height: number,
  ) => Thumbnail;
  decide: (grey: Thumbnail, time: number) => FrameDecision;
  /** Counts a frame as read. Returns whether it's settled */
  accept: (grey: Thumbnail, time: number) => boolean;
  follow?: (page: FoundPage) => void;
  /** Asked about frames that came late. If so, the gap is played again, slower */
  missedChange?: (grey: Thumbnail) => boolean;
  /** Asked about "moving" frames once the page has settled, to still read them */
  isPassedPage?: (grey: Thumbnail) => boolean;
};

type PassedFrame = {
  grey: Thumbnail;
  time: number;
};

type ReadVideoFramesOptions = {
  sampler: VideoSampler;
  onFrame: FrameReader;
  onProgress: (fraction: number) => void;
  signal: AbortSignal;
};

/** The browser can't decode the video (HEVC and AV1 aren't supported everywhere). */
export class UnsupportedVideoError extends Error {
  constructor() {
    super("The browser can't play this video");
    this.name = "UnsupportedVideoError";
  }
}

export function thumbnailContext(width: number, height: number) {
  const canvas = new OffscreenCanvas(width, height);

  const context = canvas.getContext("2d", {
    willReadFrequently: true,
  });

  if (!context) {
    throw new Error("Canvas rendering unavailable");
  }

  return context;
}

export function readThumbnail(
  context: OffscreenCanvasRenderingContext2D,
): Thumbnail {
  const { width, height } = context.canvas;
  const { data } = context.getImageData(0, 0, width, height);
  const grey = new Uint8Array(width * height);

  for (let i = 0; i < grey.length; i++) {
    grey[i] = (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3;
  }

  return grey;
}

export function thumbnailDifference(a: Thumbnail, b: Thumbnail) {
  let total = 0;

  for (let i = 0; i < a.length; i++) {
    total += Math.abs(a[i] - b[i]);
  }

  return total / a.length;
}

/**
 * Picks frames of a scrolling list: whenever it has come to rest somewhere new,
 * and every MAX_GAP while it moves, so that each frame overlaps the one before.
 */
export class FrameSampler implements VideoSampler {
  readonly interval = SAMPLE_INTERVAL;
  readonly playbackRate = PLAYBACK_RATE;

  private context = thumbnailContext(THUMB_WIDTH, THUMB_HEIGHT);
  private previous: Thumbnail | null = null;
  private read: Thumbnail | null = null;
  private lastRead = Number.NEGATIVE_INFINITY;

  thumbnail(source: CanvasImageSource) {
    this.context.drawImage(source, 0, 0, THUMB_WIDTH, THUMB_HEIGHT);

    return readThumbnail(this.context);
  }

  decide(grey: Thumbnail, time: number): FrameDecision {
    const motion = this.previous ? thumbnailDifference(grey, this.previous) : 0;

    const change = this.read
      ? thumbnailDifference(grey, this.read)
      : Number.POSITIVE_INFINITY;

    this.previous = grey;

    if (change < CHANGED) {
      return "unchanged";
    }

    if (motion >= STILL && time - this.lastRead < MAX_GAP) {
      return "moving";
    }

    return "read";
  }

  accept(grey: Thumbnail, time: number) {
    this.lastRead = time;
    this.read = grey;

    return true;
  }
}

/** A copy of the frame to scan, shrunk as screenshots are. */
export function frameBitmap(
  source: ImageBitmapSource,
  sourceWidth: number,
  sourceHeight: number,
) {
  const scale = Math.min(1, MAX_WIDTH / sourceWidth);

  return createImageBitmap(source, {
    resizeWidth: Math.round(sourceWidth * scale),
    resizeHeight: Math.round(sourceHeight * scale),
    resizeQuality: "high",
  });
}

/** Files take less memory than frames. Takes over the frame. */
export async function packFrame(frame: ImageBitmap) {
  const canvas = new OffscreenCanvas(frame.width, frame.height);
  const context = canvas.getContext("bitmaprenderer");

  if (!context) {
    frame.close();

    throw new Error("Canvas rendering unavailable");
  }

  context.transferFromImageBitmap(frame);

  return canvas.convertToBlob({
    type: "image/jpeg",
    quality: PACKED_QUALITY,
  });
}

export function abortError() {
  return new DOMException("Scan canceled", "AbortError");
}

export function isAbortError(error: unknown) {
  return error instanceof DOMException && error.name === "AbortError";
}

/**
 * Only an unsupported source or a failed decode means the format is the
 * problem; other media errors (like running out of memory) are plain failures.
 */
function mediaError(video: HTMLVideoElement) {
  const code = video.error?.code;

  if (
    code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED ||
    code === MediaError.MEDIA_ERR_DECODE
  ) {
    return new UnsupportedVideoError();
  }

  return new Error(
    `The video couldn't be played: ${video.error?.message || `error ${code}`}`,
  );
}

/** Resolves on the event, rejects on a media error, a timeout or an abort. */
function waitFor(
  video: HTMLVideoElement,
  event: string,
  signal: AbortSignal,
  timeoutMessage: string,
) {
  return new Promise<void>((resolve, reject) => {
    function cleanup() {
      clearTimeout(timeout);
      video.removeEventListener(event, onEvent);
      video.removeEventListener("error", onError);
      signal.removeEventListener("abort", onAbort);
    }

    function onEvent() {
      cleanup();
      resolve();
    }

    function onError() {
      cleanup();
      reject(mediaError(video));
    }

    function onAbort() {
      cleanup();
      reject(abortError());
    }

    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error(timeoutMessage));
    }, LOAD_TIMEOUT);

    video.addEventListener(event, onEvent);
    video.addEventListener("error", onError);
    signal.addEventListener("abort", onAbort);
  });
}

/**
 * Waits for the video's size and length. iOS doesn't load any frames until the
 * video plays (it ignores preload), so waiting for the first frame here would
 * never end there.
 */
async function loadMetadata(video: HTMLVideoElement, signal: AbortSignal) {
  if (video.readyState < HTMLMediaElement.HAVE_METADATA) {
    await waitFor(
      video,
      "loadedmetadata",
      signal,
      "The video's details didn't load",
    );
  }

  // A video track the browser can't decode often has no size
  if (video.videoWidth === 0) {
    throw new UnsupportedVideoError();
  }
}

/**
 * Puts a muted video on the page where it can't be seen. WebKit pauses muted
 * videos that aren't on the page or on the screen, so the video is kept on
 * screen, too small and faint to notice.
 */
export function placeUnseen(video: HTMLVideoElement) {
  video.muted = true;
  video.playsInline = true;
  video.disableRemotePlayback = true;

  Object.assign(video.style, {
    position: "fixed",
    left: "0",
    top: "0",
    width: "1px",
    height: "1px",
    opacity: "0.01",
    pointerEvents: "none",
  });

  video.setAttribute("aria-hidden", "true");
  document.body.append(video);
}

export async function readVideoFrames(
  file: Blob,
  { sampler, onFrame, onProgress, signal }: ReadVideoFramesOptions,
) {
  signal.throwIfAborted();

  const video = document.createElement("video");

  if (!("requestVideoFrameCallback" in video)) {
    throw new UnsupportedVideoError();
  }

  const url = URL.createObjectURL(file);

  video.preload = "auto";
  placeUnseen(video);
  video.src = url;

  const pending = new Set<Promise<void>>();

  // Stretches of the video that playback skipped
  const holes: [
    number,
    number,
  ][] = [];

  // Frames passed over since the page last settled, and the times of those that
  // have to be read after all
  let passed: PassedFrame[] = [];
  const passedPages: number[] = [];

  let lastSample = Number.NEGATIVE_INFINITY;
  let failure: unknown = null;
  let reportedPercent = -1;

  let misses = 0;
  let missedAt = 0;
  let replays = 0;

  // Set once playback is over and the video is sought through instead (to fill
  // in what playback skipped, or throughout when it may not play), so it
  // mustn't start playing again
  let seeking = false;

  function shouldPlay() {
    return (
      !seeking &&
      pending.size < MAX_PENDING &&
      !document.hidden &&
      !signal.aborted
    );
  }

  function resume() {
    if (shouldPlay() && video.paused && !video.ended) {
      video.play().catch(() => {});
    }
  }

  function onVisibilityChange() {
    if (document.hidden) {
      video.pause();
    } else {
      resume();
    }
  }

  function replaySlower() {
    replays = missedAt === lastSample ? replays + 1 : 1;
    misses++;
    missedAt = lastSample;
    video.playbackRate = Math.max(MIN_PLAYBACK_RATE, video.playbackRate / 2);
    video.currentTime = lastSample;
  }

  function speedUp(time: number) {
    if (
      video.playbackRate < sampler.playbackRate &&
      time - missedAt > SPEED_UP_AFTER * misses
    ) {
      missedAt = time;
      video.playbackRate *= 2;
    }
  }

  function consider(time: number) {
    if (time - lastSample < sampler.interval - EARLY_FRAME) {
      return;
    }

    const gap = lastSample >= 0 ? time - lastSample : 0;
    const grey = sampler.thumbnail(video, video.videoWidth, video.videoHeight);

    const isMissing =
      gap > sampler.interval + LATE_FRAME &&
      !seeking &&
      sampler.missedChange?.(grey);

    if (isMissing && (missedAt !== lastSample || replays < MAX_REPLAYS)) {
      replaySlower();

      return;
    }

    speedUp(time);

    if (isMissing || gap > MAX_GAP + SAMPLE_INTERVAL) {
      holes.push([
        lastSample,
        time,
      ]);
    }

    lastSample = time;

    // Whole percents only, so the page isn't redrawn for every frame
    const percent =
      video.duration > 0 ? Math.floor((time / video.duration) * 100) : 0;

    if (percent !== reportedPercent) {
      reportedPercent = percent;
      onProgress(percent / 100);
    }

    const decision = sampler.decide(grey, time);

    if (decision === "moving") {
      passed.push({
        grey,
        time,
      });

      return;
    }

    keepPassedPages();

    if (decision === "read" || decision === "repeat") {
      readFrame(time, sampler.accept(grey, time));
    }
  }

  function keepPassedPages() {
    for (const { grey, time } of passed) {
      if (sampler.isPassedPage?.(grey)) {
        passedPages.push(time);
      }
    }

    passed = [];
  }

  function readFrame(time: number, settled: boolean) {
    const job = frameBitmap(video, video.videoWidth, video.videoHeight)
      .then((image) =>
        onFrame({
          image,
          time,
          settled,
        }),
      )
      .then((page) => page && sampler.follow?.(page))
      .catch((error) => {
        failure ??= error;
      })
      .finally(() => {
        pending.delete(job);
        resume();
      });

    pending.add(job);

    if (!shouldPlay()) {
      video.pause();
    }
  }

  // Waits for room among the frames being scanned before seeking
  async function seekTo(time: number) {
    while (pending.size >= MAX_PENDING) {
      await Promise.race(pending);
    }

    if (signal.aborted) {
      throw abortError();
    }

    video.currentTime = time;
    await waitFor(video, "seeked", signal, "The video stopped loading");
  }

  // Steps through the video by seeking, for when it isn't allowed to play
  // (like in iOS Low Power Mode). Slower, but sees every sampled frame
  async function seekThrough() {
    for (let time = 0; time < video.duration; time += sampler.interval) {
      await seekTo(time);
      consider(time);
    }
  }

  try {
    await loadMetadata(video, signal);

    document.addEventListener("visibilitychange", onVisibilityChange);
    video.playbackRate = sampler.playbackRate;

    const played = await new Promise<boolean>((resolve, reject) => {
      let started = false;

      // iOS only loads the video once it plays, so this is where a video that
      // won't load shows up
      const stalled = setTimeout(() => {
        if (!started) {
          reject(new Error("The video didn't start playing"));
        }
      }, LOAD_TIMEOUT);

      function finish(result: boolean) {
        clearTimeout(stalled);
        resolve(result);
      }

      function onVideoFrame(
        _now: number,
        metadata: VideoFrameCallbackMetadata,
      ) {
        // Seeks show frames too, which the seeking code reads itself
        if (signal.aborted || seeking) {
          return;
        }

        started = true;

        if (!video.seeking) {
          consider(metadata.mediaTime);
        }

        video.requestVideoFrameCallback(onVideoFrame);
      }

      video.requestVideoFrameCallback(onVideoFrame);

      video.addEventListener("ended", () => finish(true), {
        once: true,
      });

      video.addEventListener(
        "error",
        () => {
          clearTimeout(stalled);
          reject(mediaError(video));
        },
        {
          once: true,
        },
      );

      signal.addEventListener("abort", () => {
        clearTimeout(stalled);
        reject(abortError());
      });

      video.play().catch((error: unknown) => {
        if (!(error instanceof DOMException)) {
          clearTimeout(stalled);
          reject(error);
        } else if (error.name === "NotAllowedError" && !started) {
          // Autoplay is blocked, even muted
          finish(false);
        }
        // A pause right after starting interrupts play() (AbortError), which
        // isn't an error
      });
    });

    seeking = true;
    document.removeEventListener("visibilitychange", onVisibilityChange);

    if (!played) {
      await seekThrough();
    }

    const step = sampler.interval * 2;

    for (const [from, to] of holes) {
      for (let time = from + step; time < to; time += step) {
        await seekTo(time);
        readFrame(time, false);
      }
    }

    keepPassedPages();

    for (const time of passedPages) {
      await seekTo(time + SEEK_MARGIN);
      readFrame(time, false);
    }

    await Promise.all(pending);

    onProgress(1);

    if (failure) {
      throw failure;
    }
  } finally {
    document.removeEventListener("visibilitychange", onVisibilityChange);
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
    video.remove();
  }
}
