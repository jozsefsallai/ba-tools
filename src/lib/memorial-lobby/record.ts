import type { ResolvedMemorialLobby } from "@/lib/memorial-lobby/renderer";

export type MemorialLobbyRecordingOptions = {
  lobby: ResolvedMemorialLobby;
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

export class RecordingUnsupportedError extends Error {}

type Codec = "avc" | "vp9" | "av1" | "vp8";

const CODECS: {
  codec: Codec;
  strings: string[];
  bitsPerPixel: number;
}[] = [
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

export function estimateVideoSize(
  width: number,
  height: number,
  fps: number,
  seconds: number,
) {
  const OVERSHOOT = 1.35;

  return (
    (width * height * fps * CODECS[0].bitsPerPixel * seconds * OVERSHOOT) / 8
  );
}

const KEY_FRAME_INTERVAL = 2;

const MAX_ENCODE_QUEUE = 4;

const FRAMES_PER_YIELD = 5;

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
        // invalid codec string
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

    let loopStart: number | null = null;

    let cachedLoop: {
      start: number;
      packets: InstanceType<typeof mediabunny.EncodedPacket>[];
    } | null = null;

    let writing = Promise.resolve();
    let encoderError: unknown = null;
    let firstMeta = true;

    encoder = new VideoEncoder({
      output: (chunk, meta) => {
        const packet = mediabunny.EncodedPacket.fromEncodedChunk(chunk);
        const frame = Math.round(packet.timestamp * fps);

        if (
          cachedLoop &&
          frame >= cachedLoop.start &&
          frame < cachedLoop.start + loopFrames
        ) {
          cachedLoop.packets.push(packet);
        }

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

    let { intro, loop } = renderer.playbackLength;
    let loopFrames = Math.round(loop * fps);
    let totalFrames = Math.max(1, Math.round(intro * fps) + loopFrames * loops);

    let lastKeyFrame = 0;
    let drawing = true;

    for (let frame = 0; frame < totalFrames; frame++) {
      signal?.throwIfAborted();

      if (encoderError) {
        throw encoderError;
      }

      renderer.advance(frame === 0 ? 0 : 1 / fps);

      if (loopStart === null) {
        ({ intro, loop } = renderer.playbackLength);
        loopFrames = Math.round(loop * fps);
        totalFrames = Math.max(1, Math.round(intro * fps) + loopFrames * loops);

        if (loopFrames > 0 && frame >= Math.round(intro * fps)) {
          loopStart = frame;
          renderer.setRecordingLoops({
            start: frame / fps,
            length: loopFrames / fps,
            end: totalFrames / fps,
            frame: 1 / fps,
          });
        }
      }

      const loopBegins =
        loopStart !== null && (frame - loopStart) % loopFrames === 0;

      if (loopBegins) {
        if (renderer.playingSpecialClip || !cachedLoop) {
          drawing = true;
          cachedLoop ??= renderer.playingSpecialClip
            ? null
            : {
                start: frame,
                packets: [],
              };
        } else {
          drawing = false;

          await encoder.flush();
          await writing;

          const offset = (frame - cachedLoop.start) / fps;

          for (const packet of cachedLoop.packets) {
            await source.add(
              packet.clone({
                timestamp: packet.timestamp + offset,
              }),
            );
          }
        }
      }

      if (drawing) {
        renderer.draw();

        const keyFrame =
          frame === 0 || loopBegins || frame - lastKeyFrame >= keyFrameEvery;

        if (keyFrame) {
          lastKeyFrame = frame;
        }

        const videoFrame = new VideoFrame(canvas, {
          timestamp: Math.round((frame * 1e6) / fps),
          duration: Math.round(1e6 / fps),
        });

        encoder.encode(videoFrame, {
          keyFrame,
        });
        videoFrame.close();

        while (encoder.encodeQueueSize >= MAX_ENCODE_QUEUE) {
          await new Promise((resolve) =>
            encoder?.addEventListener("dequeue", resolve, {
              once: true,
            }),
          );
        }
      }

      onProgress?.((frame + 1) / totalFrames);

      if (frame % FRAMES_PER_YIELD === 0) {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }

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
