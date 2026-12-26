import type { SamplerKind } from "@/lib/scan-video/samplers";
import type { FoundPage, PickedFrame } from "@/lib/scan-video/video";

export type ScreenRelayRequest =
  | {
      kind: "start";
      frames: ReadableStream<VideoFrame>;
      /** Gets every frame, then null. Answers each one that was taken */
      port: MessagePort;
    }
  | {
      kind: "stop";
    };

export type ScreenWorkerRequest =
  | {
      kind: "start";
      port: MessagePort;
      sampler: SamplerKind;
    }
  | {
      kind: "scanned";
      id: number;
      page?: FoundPage;
    };

export type ScreenWorkerResponse =
  | {
      kind: "frame";
      id: number;
      frame: PickedFrame;
    }
  | {
      kind: "end";
    }
  | {
      kind: "error";
      error: string;
    };
