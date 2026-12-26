import { FrameQueue } from "@/lib/scan-video/frame-queue";
import { createSampler } from "@/lib/scan-video/samplers";
import type {
  ScreenWorkerRequest,
  ScreenWorkerResponse,
} from "@/lib/scan-video/screen-worker-types";
import { readTrackFrames } from "@/lib/scan-video/track-reader";
import type { FoundPage, PickedFrame } from "@/lib/scan-video/video";

type StartRequest = Extract<
  ScreenWorkerRequest,
  {
    kind: "start";
  }
>;

const scans = new Map<number, (page?: FoundPage) => void>();

let nextId = 0;

function post(message: ScreenWorkerResponse, transfer: Transferable[] = []) {
  self.postMessage(message, {
    transfer,
  });
}

function sendFrame(frame: PickedFrame) {
  return new Promise<FoundPage | undefined>((resolve) => {
    const id = nextId++;

    scans.set(id, resolve);

    post(
      {
        kind: "frame",
        id,
        frame,
      },
      frame.image instanceof ImageBitmap
        ? [
            frame.image,
          ]
        : [],
    );
  });
}

function framesFrom(port: MessagePort) {
  const waiting: (VideoFrame | null)[] = [];

  let wake: (() => void) | undefined;

  port.onmessage = ({ data }: MessageEvent<VideoFrame | null>) => {
    waiting.push(data);
    wake?.();
  };

  return new ReadableStream<VideoFrame>({
    async pull(controller) {
      while (waiting.length === 0) {
        await new Promise<void>((resolve) => {
          wake = resolve;
        });
      }

      const frame = waiting.shift();

      if (!frame) {
        controller.close();

        return;
      }

      controller.enqueue(frame);
      port.postMessage("taken");
    },
  });
}

async function start({ port, sampler: kind }: StartRequest) {
  try {
    const sampler = createSampler(kind);
    const queue = new FrameQueue(sampler, sendFrame);

    await readTrackFrames(framesFrom(port), sampler, queue);
    await queue.finish();

    post({
      kind: "end",
    });
  } catch (error) {
    post({
      kind: "error",
      error: error instanceof Error ? error.message : "Reading failed",
    });
  }
}

self.onmessage = ({ data }: MessageEvent<ScreenWorkerRequest>) => {
  if (data.kind === "start") {
    void start(data);
  } else {
    scans.get(data.id)?.(data.page);
    scans.delete(data.id);
  }
};
