import type { ResolvedMemorialLobbyVersion } from "@/lib/student-spine";

// Codecs in order of preference, each with the codec strings to try (highest
// level first) and the bits per pixel to encode at.
const CODECS: CodecCandidate[] = [
  {
    codec: "vp9",
    strings: [
      "vp09.00.51.08",
      "vp09.00.41.08",
    ],
    bitsPerPixel: 0.03,
  },
  {
    codec: "av1",
    strings: [
      "av01.0.13M.08",
      "av01.0.12M.08",
      "av01.0.08M.08",
    ],
    bitsPerPixel: 0.04,
  },
  {
    codec: "vp8",
    strings: [
      "vp8",
    ],
    bitsPerPixel: 0.06,
  },
  {
    codec: "avc",
    strings: [
      "avc1.640034",
      "avc1.640033",
      "avc1.640032",
      "avc1.64002A",
      "avc1.640028",
    ],
    bitsPerPixel: 0.06,
  },
];

const RENDER_SECONDS_PER_PIXEL = 4e-9;

// Seconds between key frames.
const KEY_FRAME_INTERVAL = 2;

const MAX_ENCODE_QUEUE = 4;

// Milliseconds of rendering between yields to the page.
const YIELD_INTERVAL = 100;

// How far encoders overshoot the target bitrate, for the size estimate.
const SIZE_OVERSHOOT = 1.35;

export type MemorialLobbyRecordingOptions = {
  lobby: ResolvedMemorialLobbyVersion;
  animation: string | null;
  width: number;
  height: number;
  fps: number;
  loops: number;
  signal?: AbortSignal;
  onProgress?: (progress: number) => void;
};

export type MemorialLobbyRecording = {
  blob: Blob;
  extension: string;
};

type Codec = "avc" | "vp9" | "av1" | "vp8";

type CodecCandidate = {
  codec: Codec;
  strings: string[];
  bitsPerPixel: number;
};

export class RecordingUnsupportedError extends Error {}

export function estimateVideoSize(
  width: number,
  height: number,
  fps: number,
  seconds: number,
) {
  return (
    (width * height * fps * CODECS[0].bitsPerPixel * seconds * SIZE_OVERSHOOT) /
    8
  );
}

export function estimateRenderTime(
  width: number,
  height: number,
  fps: number,
  seconds: number,
) {
  return width * height * fps * seconds * RENDER_SECONDS_PER_PIXEL;
}

function yieldToPage() {
  return new Promise<void>((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => resolve();
    channel.port2.postMessage(null);
  });
}

async function findEncoderConfig(width: number, height: number, fps: number) {
  for (const { codec, strings, bitsPerPixel } of CODECS) {
    for (const string of strings) {
      const config: VideoEncoderConfig = {
        codec: string,
        width,
        height,
        framerate: fps,
        bitrate: Math.round(width * height * fps * bitsPerPixel),
        latencyMode: "quality",
        ...(codec === "avc"
          ? {
              avc: {
                format: "avc",
              },
            }
          : {}),
      };

      try {
        const { supported } = await VideoEncoder.isConfigSupported(config);

        if (supported) {
          return {
            codec,
            config,
          };
        }
      } catch {
        // Browsers throw on codec strings they can't parse; try the next one.
      }
    }
  }

  return null;
}

export async function recordMemorialLobby({
  lobby,
  animation,
  width,
  height,
  fps,
  loops,
  signal,
  onProgress,
}: MemorialLobbyRecordingOptions): Promise<MemorialLobbyRecording> {
  if (typeof VideoEncoder === "undefined") {
    throw new RecordingUnsupportedError("WebCodecs is not supported");
  }

  const [{ MemorialLobbyRenderer }, mediabunny, found] = await Promise.all([
    import("@/lib/memorial-lobby/renderer"),
    import("mediabunny"),
    findEncoderConfig(width, height, fps),
  ]);

  if (!found) {
    throw new RecordingUnsupportedError(
      `No video codec can encode ${width}x${height}`,
    );
  }

  signal?.throwIfAborted();

  const { codec, config } = found;

  const canvas = document.createElement("canvas");

  const renderer = new MemorialLobbyRenderer(canvas, width, height, {
    manual: true,
  });

  const output = new mediabunny.Output({
    format:
      codec === "avc"
        ? new mediabunny.Mp4OutputFormat({
            fastStart: "in-memory",
          })
        : new mediabunny.WebMOutputFormat(),
    target: new mediabunny.BufferTarget(),
  });

  const source = new mediabunny.EncodedVideoPacketSource(codec);

  output.addVideoTrack(source, {
    frameRate: fps,
  });

  let started = false;
  let encoder: VideoEncoder | null = null;

  try {
    await renderer.load(lobby);
    signal?.throwIfAborted();

    if (animation !== null) {
      renderer.playAnimation(animation);
    }

    await output.start();
    started = true;

    let writing = Promise.resolve();
    let encoderError: unknown = null;
    let firstMeta = true;

    encoder = new VideoEncoder({
      output: (chunk, meta) => {
        const packet = mediabunny.EncodedPacket.fromEncodedChunk(chunk);

        const packetMeta = firstMeta ? meta : undefined;
        firstMeta = false;

        writing = writing.then(() => source.add(packet, packetMeta));
      },
      error: (err) => {
        encoderError = err;
      },
    });

    encoder.configure(config);

    const keyFrameEvery = Math.max(1, Math.round(KEY_FRAME_INTERVAL * fps));

    let lastYield = performance.now();

    for (let frame = 0; ; frame++) {
      signal?.throwIfAborted();

      if (encoderError) {
        throw encoderError;
      }

      const { intro, loop } = renderer.playbackLength;
      const totalFrames = Math.max(1, Math.round((intro + loop * loops) * fps));

      if (frame >= totalFrames) {
        break;
      }

      renderer.renderFrame(frame === 0 ? 0 : 1 / fps);

      const videoFrame = new VideoFrame(canvas, {
        timestamp: Math.round((frame * 1e6) / fps),
        duration: Math.round(1e6 / fps),
      });

      encoder.encode(videoFrame, {
        keyFrame: frame % keyFrameEvery === 0,
      });

      videoFrame.close();

      while (encoder.encodeQueueSize >= MAX_ENCODE_QUEUE) {
        await new Promise((resolve) =>
          encoder?.addEventListener("dequeue", resolve, {
            once: true,
          }),
        );
      }

      if (performance.now() - lastYield >= YIELD_INTERVAL) {
        onProgress?.((frame + 1) / totalFrames);
        await yieldToPage();
        lastYield = performance.now();
      }
    }

    onProgress?.(1);

    await encoder.flush();
    await writing;

    if (encoderError) {
      throw encoderError;
    }

    await output.finalize();
  } catch (err) {
    if (started) {
      await output.cancel().catch(() => {});
    }

    throw err;
  } finally {
    if (encoder && encoder.state !== "closed") {
      encoder.close();
    }

    renderer.destroy();
  }

  const buffer = output.target.buffer;

  if (!buffer) {
    throw new Error("The video is empty");
  }

  return {
    blob: new Blob(
      [
        buffer,
      ],
      {
        type: output.format.mimeType,
      },
    ),
    extension: output.format.fileExtension,
  };
}
