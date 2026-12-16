import type { StudentVoiceManifest } from "@/lib/game-data/contract";
import { BubblePainter } from "@/lib/memorial-lobby/bubble-painter";
import type {
  MemorialLobbyEvents,
  MemorialLobbyTalkTiming,
} from "@/lib/memorial-lobby/renderer";
import { SOUNDTRACK_FORMAT, Soundtrack } from "@/lib/memorial-lobby/soundtrack";
import {
  findSubtitle,
  type LobbyTextLanguage,
  type LobbyVoice,
  subtitleLanguages,
  voiceLineUrl,
} from "@/lib/memorial-lobby/voice";
import { sleep } from "@/lib/sleep";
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

const MP4_AUDIO_CODECS: AudioCodec[] = [
  "aac",
  "opus",
];

const WEBM_AUDIO_CODECS: AudioCodec[] = [
  "opus",
];

const AUDIO_BITRATE = 160_000;

const RENDER_SECONDS_PER_PIXEL = 4e-9;

// Seconds between key frames.
const KEY_FRAME_INTERVAL = 2;

const MAX_ENCODE_QUEUE = 4;

// Milliseconds of rendering between yields to the page.
const YIELD_INTERVAL = 100;

// Background renders yield more often and pause (ms), so the page stays smooth.
const BACKGROUND_YIELD_INTERVAL = 16;
const BACKGROUND_PAUSE = 8;

// How far encoders overshoot the target bitrate, for the size estimate.
const SIZE_OVERSHOOT = 1.35;

export type MemorialLobbyRecordingOptions = {
  lobby: ResolvedMemorialLobbyVersion;
  animation: string | null;
  talks: MemorialLobbyTalkTiming[];
  speech: MemorialLobbySpeech | null;
  audio: boolean;
  width: number;
  height: number;
  fps: number;
  loops: number;
  signal?: AbortSignal;
  isInBackground?: () => boolean;
  onProgress?: (progress: number) => void;
};

export type MemorialLobbySpeech = {
  manifest: StudentVoiceManifest;
  studentId: string;
  isGlobalLobby: boolean;
  voice: LobbyVoice;
  textLanguage: LobbyTextLanguage | null;
};

export type MemorialLobbyRecording = {
  blob: Blob;
  extension: string;
};

type Codec = "avc" | "vp9" | "av1" | "vp8";

type AudioCodec = "aac" | "opus";

type CodecCandidate = {
  codec: Codec;
  strings: string[];
  bitsPerPixel: number;
};

export class RecordingUnsupportedError extends Error {}

export class AudioUnsupportedError extends Error {}

export function estimateVideoSize(
  width: number,
  height: number,
  fps: number,
  seconds: number,
  audio: boolean,
) {
  const videoBitrate =
    width * height * fps * CODECS[0].bitsPerPixel * SIZE_OVERSHOOT;

  return ((videoBitrate + (audio ? AUDIO_BITRATE : 0)) * seconds) / 8;
}

export function estimateRenderTime(
  width: number,
  height: number,
  fps: number,
  seconds: number,
) {
  return width * height * fps * seconds * RENDER_SECONDS_PER_PIXEL;
}

function createFrameContext(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d", {
    alpha: false,
  });

  if (!context) {
    throw new RecordingUnsupportedError("Canvas is not supported");
  }

  return context;
}

function yieldToPage() {
  return new Promise<void>((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => resolve();
    channel.port2.postMessage(null);
  });
}

// Failed encoders never get to the frames they have queued.
function nextDequeue(
  encoder: VideoEncoder,
  failed: AbortSignal,
  canceled?: AbortSignal,
) {
  return new Promise<void>((resolve) => {
    function finish() {
      encoder.removeEventListener("dequeue", finish);
      failed.removeEventListener("abort", finish);
      canceled?.removeEventListener("abort", finish);
      resolve();
    }

    encoder.addEventListener("dequeue", finish);
    failed.addEventListener("abort", finish);
    canceled?.addEventListener("abort", finish);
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

function throwAudioError(err: unknown): never {
  // Not every browser decodes Ogg Vorbis. Encoders fail with it as well.
  if (err instanceof DOMException && err.name === "EncodingError") {
    throw new AudioUnsupportedError("Audio can't be decoded or encoded", {
      cause: err,
    });
  }

  throw err;
}

async function createSoundtrack(lobbyId: number, signal?: AbortSignal) {
  if (
    typeof AudioEncoder === "undefined" ||
    typeof OfflineAudioContext === "undefined"
  ) {
    throw new AudioUnsupportedError("Audio can't be encoded");
  }

  const soundtrack = new Soundtrack(signal);

  await soundtrack.loadBgm(lobbyId).catch(throwAudioError);

  return soundtrack;
}

async function createBubblePainter(
  lobby: ResolvedMemorialLobbyVersion,
  manifest: StudentVoiceManifest,
  language: LobbyTextLanguage,
  width: number,
  height: number,
) {
  const painter = new BubblePainter(lobby.scene?.bubbles, {
    width,
    height,
  });

  await painter.load(subtitleLanguages(manifest, language));

  return painter;
}

export async function recordMemorialLobby({
  lobby,
  animation,
  talks,
  speech,
  audio,
  width,
  height,
  fps,
  loops,
  signal,
  isInBackground,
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

  const { codec, config } = found;
  const isMp4 = codec === "avc";
  const textLanguage = speech?.textLanguage ?? null;

  const [soundtrack, bubbles] = await Promise.all([
    audio ? createSoundtrack(lobby.id, signal) : null,
    speech && textLanguage
      ? createBubblePainter(lobby, speech.manifest, textLanguage, width, height)
      : null,
  ]);

  const audioQuality = new mediabunny.Quality({
    bitrate: AUDIO_BITRATE,
  });

  const audioCodec =
    soundtrack &&
    (await mediabunny.getFirstEncodableAudioCodec(
      isMp4 ? MP4_AUDIO_CODECS : WEBM_AUDIO_CODECS,
      {
        ...SOUNDTRACK_FORMAT,
        quality: audioQuality,
      },
    ));

  if (soundtrack && !audioCodec) {
    throw new AudioUnsupportedError("No audio codec can be encoded");
  }

  signal?.throwIfAborted();

  const canvas = document.createElement("canvas");

  const failed = new AbortController();

  // Browsers drop the oldest context when a page has too many, and the rest of
  // the video would be black.
  canvas.addEventListener("webglcontextlost", () =>
    failed.abort(new Error("The WebGL context was lost")),
  );

  const frameContext = bubbles && createFrameContext(width, height);

  let time = 0;

  const events: MemorialLobbyEvents = {
    voiceLine: (name) => {
      const url =
        speech &&
        voiceLineUrl(
          speech.manifest,
          speech.studentId,
          name,
          speech.voice,
          speech.isGlobalLobby,
        );

      if (url) {
        soundtrack?.playLine(url, time);
      }
    },
    silence: () => soundtrack?.silence(time),
    subtitle: (subtitle) => {
      const spoken =
        subtitle &&
        speech &&
        textLanguage &&
        findSubtitle(speech.manifest, subtitle, textLanguage);

      if (spoken) {
        bubbles?.show(subtitle.play, spoken, time);
      } else {
        bubbles?.hide(time);
      }
    },
  };

  const renderer = new MemorialLobbyRenderer(canvas, width, height, {
    manual: true,
    events,
  });

  const output = new mediabunny.Output({
    format: isMp4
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

  const audioSource = audioCodec
    ? new mediabunny.AudioBufferSource({
        codec: audioCodec,
        quality: audioQuality,
      })
    : null;

  if (audioSource) {
    output.addAudioTrack(audioSource);
  }

  let started = false;
  let encoder: VideoEncoder | null = null;

  try {
    await renderer.load(lobby);
    signal?.throwIfAborted();

    renderer.setTalks(talks);

    if (animation !== null) {
      renderer.playAnimation(animation);
    }

    await output.start();
    started = true;

    let writing = Promise.resolve();
    let firstMeta = true;

    encoder = new VideoEncoder({
      output: (chunk, meta) => {
        const packet = mediabunny.EncodedPacket.fromEncodedChunk(chunk);

        const packetMeta = firstMeta ? meta : undefined;
        firstMeta = false;

        writing = writing
          .then(() => source.add(packet, packetMeta))
          .catch((err) => failed.abort(err));
      },
      error: (err) => {
        failed.abort(err);
      },
    });

    encoder.configure(config);

    const keyFrameEvery = Math.max(1, Math.round(KEY_FRAME_INTERVAL * fps));

    let lastYield = performance.now();

    for (let frame = 0; ; frame++) {
      signal?.throwIfAborted();
      failed.signal.throwIfAborted();

      if (soundtrack?.error) {
        throwAudioError(soundtrack.error);
      }

      const { intro, loop } = renderer.playbackLength;
      const totalFrames = Math.max(1, Math.round((intro + loop * loops) * fps));

      if (frame >= totalFrames) {
        break;
      }

      time = frame / fps;
      renderer.renderFrame(frame === 0 ? 0 : 1 / fps);

      if (bubbles && frameContext) {
        frameContext.drawImage(canvas, 0, 0);
        bubbles.draw(frameContext, time);
      }

      const videoFrame = new VideoFrame(frameContext?.canvas ?? canvas, {
        timestamp: Math.round((frame * 1e6) / fps),
        duration: Math.round(1e6 / fps),
      });

      try {
        encoder.encode(videoFrame, {
          keyFrame: frame % keyFrameEvery === 0,
        });
      } finally {
        videoFrame.close();
      }

      while (
        !failed.signal.aborted &&
        !signal?.aborted &&
        encoder.encodeQueueSize >= MAX_ENCODE_QUEUE
      ) {
        await nextDequeue(encoder, failed.signal, signal);
      }

      // Browsers slow down the timers of hidden tabs, which need no pauses.
      const sharesPage = !document.hidden && !!isInBackground?.();

      const yieldInterval = sharesPage
        ? BACKGROUND_YIELD_INTERVAL
        : YIELD_INTERVAL;

      if (performance.now() - lastYield >= yieldInterval) {
        onProgress?.((frame + 1) / totalFrames);

        await (sharesPage ? sleep(BACKGROUND_PAUSE) : yieldToPage());

        lastYield = performance.now();
      }
    }

    onProgress?.(1);

    await encoder.flush();
    await writing;

    signal?.throwIfAborted();
    failed.signal.throwIfAborted();

    if (soundtrack && audioSource) {
      const sound = await soundtrack.mix(time + 1 / fps).catch(throwAudioError);

      signal?.throwIfAborted();

      await audioSource.add(sound).catch((err) => {
        throw new AudioUnsupportedError("Audio can't be encoded", {
          cause: err,
        });
      });

      audioSource.close();
      signal?.throwIfAborted();
    }

    // Also flushes the audio encoder.
    await output.finalize().catch(throwAudioError);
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
