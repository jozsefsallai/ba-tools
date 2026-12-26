"use client";

import { useTranslations } from "next-intl";
import { startTransition, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { v4 as uuid } from "uuid";
import { createSampler, type SamplerKind } from "@/lib/scan-video/samplers";
import { readScreenFrames, requestScreen } from "@/lib/scan-video/screen";
import {
  type FoundPage,
  isAbortError,
  type PickedFrame,
  readVideoFrames,
  UnsupportedVideoError,
} from "@/lib/scan-video/video";
import { isLive, type VideoState } from "@/lib/scan-video/video-state";

export type VideoFrame = PickedFrame & {
  video: VideoState;
  signal: AbortSignal;
};

type VideoReader = {
  load: () => Promise<unknown>;
  /** Resolves with where the page was, if the sampler needs it */
  onFrame: (frame: VideoFrame) => Promise<FoundPage | undefined>;
  /** Called when a video was read, before it counts as done */
  onEnd: () => void;
  sampler: SamplerKind;
};

function stopTracks(stream: MediaStream) {
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

export function useScanVideos({ load, onFrame, onEnd, sampler }: VideoReader) {
  const t = useTranslations();

  const [videos, setVideos] = useState<VideoState[]>([]);

  const urls = useRef(new Set<string>());

  // Kept until the video is removed, as frames can still be scanned after it failed
  const readers = useRef(new Map<string, AbortController>());

  // Ends the reading of a shared screen without discarding it
  const stops = useRef(new Map<string, AbortController>());

  // Everything can be discarded while the user is still picking a screen to share
  const session = useRef(0);

  function abortAll() {
    session.current++;

    for (const reader of readers.current.values()) {
      reader.abort();
    }

    for (const url of urls.current) {
      URL.revokeObjectURL(url);
    }

    readers.current.clear();
    urls.current.clear();
  }

  useEffect(() => abortAll, []);

  function update(id: string, changes: Partial<VideoState>) {
    setVideos((current) =>
      current.map((video) =>
        video.id === id
          ? {
              ...video,
              ...changes,
            }
          : video,
      ),
    );
  }

  async function read(video: VideoState) {
    const { id, source } = video;

    const reader = new AbortController();
    const stop = new AbortController();
    const { signal } = reader;

    readers.current.set(id, reader);
    stops.current.set(id, stop);

    const options = {
      signal,
      onFrame: (frame: PickedFrame) =>
        onFrame({
          ...frame,
          video,
          signal,
        }),
    };

    try {
      if (source.kind === "file") {
        await load();

        await readVideoFrames(source.file, {
          ...options,
          sampler: createSampler(sampler),
          // Not at once, as playback skips frames while the page is busy
          onProgress: (progress) =>
            startTransition(() =>
              update(id, {
                progress,
              }),
            ),
        });
      } else {
        // Frames wait until the scanner has loaded
        load().catch(() => {});

        await readScreenFrames(source.stream, {
          ...options,
          sampler,
          stop: stop.signal,
        });
      }

      onEnd();

      update(id, {
        status: "done",
        progress: 1,
      });
    } catch (error) {
      if (isAbortError(error)) {
        return;
      }

      console.error(error);

      update(id, {
        status:
          error instanceof UnsupportedVideoError ? "unsupported" : "failed",
      });
    } finally {
      stops.current.delete(id);

      if (source.kind === "screen") {
        stopTracks(source.stream);
      }
    }
  }

  function start(added: VideoState[]) {
    setVideos((current) => [
      ...current,
      ...added,
    ]);

    for (const video of added) {
      void read(video);
    }
  }

  function add(
    files: {
      file: File;
      order: number;
    }[],
  ) {
    start(
      files.map(({ file, order }) => {
        const url = URL.createObjectURL(file);

        urls.current.add(url);

        return {
          id: uuid(),
          name: file.name,
          source: {
            kind: "file",
            file,
            url,
          },
          order,
          status: "reading",
          progress: 0,
        };
      }),
    );
  }

  async function share(nextOrder: () => number) {
    const startedIn = session.current;

    try {
      const stream = await requestScreen(sampler);

      if (session.current !== startedIn) {
        stopTracks(stream);

        return;
      }

      start([
        {
          id: uuid(),
          name: t("tools.inventoryScanner.share.name"),
          source: {
            kind: "screen",
            stream,
          },
          order: nextOrder(),
          status: "reading",
          progress: 0,
        },
      ]);
    } catch (error) {
      // Closing the picker is a NotAllowedError too
      if (
        !(error instanceof DOMException && error.name === "NotAllowedError")
      ) {
        console.error(error);
        toast.error(t("tools.inventoryScanner.share.failed"));
      }
    }
  }

  function stopSharing() {
    for (const video of videos) {
      if (isLive(video)) {
        stops.current.get(video.id)?.abort();
      }
    }
  }

  function remove(id: string) {
    readers.current.get(id)?.abort();
    readers.current.delete(id);

    for (const { id: videoId, source } of videos) {
      if (videoId === id && source.kind === "file") {
        URL.revokeObjectURL(source.url);
        urls.current.delete(source.url);
      }
    }

    setVideos((current) => current.filter((video) => video.id !== id));
  }

  function clear() {
    abortAll();
    setVideos([]);
  }

  return {
    videos,
    live: videos.some(isLive),
    add,
    share,
    stopSharing,
    remove,
    clear,
  };
}
