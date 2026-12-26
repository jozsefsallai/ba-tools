import type { ScreenRelayRequest } from "@/lib/scan-video/screen-worker-types";

// Captures skip frames while the few they have are in use. Drawing one can take
// long, as Chromium needs the page's thread for it, so this worker only copies them

// About a second of frames, which can take up 200 MB
const MAX_WAITING = 30;

let reader: ReadableStreamDefaultReader<VideoFrame> | undefined;

async function copyFrame(frame: VideoFrame) {
  // Frames that only the graphics card has can't be copied as they are
  if (!frame.format || !frame.visibleRect) {
    return frame;
  }

  const { format, visibleRect, displayWidth, displayHeight } = frame;
  const { timestamp, colorSpace } = frame;
  const data = new ArrayBuffer(frame.allocationSize());

  try {
    const layout = await frame.copyTo(data);

    return new VideoFrame(data, {
      format,
      codedWidth: visibleRect.width,
      codedHeight: visibleRect.height,
      displayWidth,
      displayHeight,
      timestamp,
      colorSpace,
      layout,
    });
  } finally {
    frame.close();
  }
}

async function relay(frames: ReadableStream<VideoFrame>, port: MessagePort) {
  let waiting = 0;

  // The newest frame there was no room for, as none may follow it
  let latest: VideoFrame | null = null;

  function send(frame: VideoFrame) {
    waiting++;

    port.postMessage(frame, [
      frame,
    ]);
  }

  function sendLatest() {
    if (latest) {
      send(latest);
      latest = null;
    }
  }

  port.onmessage = () => {
    waiting--;
    sendLatest();
  };

  reader = frames.getReader();

  while (true) {
    const { value: frame, done } = await reader.read();

    if (done) {
      break;
    }

    const copy = await copyFrame(frame);

    if (waiting < MAX_WAITING) {
      send(copy);
    } else {
      latest?.close();
      latest = copy;
    }
  }

  sendLatest();
  port.postMessage(null);
}

self.onmessage = ({ data }: MessageEvent<ScreenRelayRequest>) => {
  if (data.kind === "start") {
    // Only errors reach the page, not rejected promises
    relay(data.frames, data.port).catch(reportError);
  } else {
    reader?.cancel().catch(() => {});
  }
};
