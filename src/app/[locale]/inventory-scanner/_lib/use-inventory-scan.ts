"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { v4 as uuid } from "uuid";
import type { ViewedScreenshot } from "@/app/[locale]/inventory-scanner/_components/screenshot-viewer";
import {
  buildEntries,
  type Edits,
  formatVideoTime,
  type InventoryEntry,
  isLive,
  isVideoFile,
  type ScreenshotState,
  type Upload,
  type VideoState,
} from "@/app/[locale]/inventory-scanner/_lib/entries";
import { track } from "@/lib/analytics/posthog.client";
import type { ItemIconCatalog } from "@/lib/inventory-scan/catalog-format";
import { InventoryScanClient } from "@/lib/inventory-scan/client";
import { mergeScreenshots } from "@/lib/inventory-scan/merge";
import type { ScopedItem } from "@/lib/inventory-scan/scope";
import { readScreenFrames, requestScreen } from "@/lib/inventory-scan/screen";
import {
  readVideoFrames,
  UnsupportedVideoError,
} from "@/lib/inventory-scan/video";

const MAX_UPLOADS = 100;

// How long scanned frames of a video wait to be shown together, in ms
const FRAME_BATCH_DELAY = 1000;

export type InventoryScan = ReturnType<typeof useInventoryScan>;

type VideoProblem = "unsupported" | "failed" | "noList";

/** The object URL an upload holds, to release when it's removed. */
function objectUrlOf(upload: ScreenshotState | VideoState) {
  if ("url" in upload) {
    return upload.url;
  }

  return upload.source.kind === "file" ? upload.source.url : null;
}

/** How much of an upload has been read, with videos counting by how far. */
function uploadProgress(upload: Upload) {
  if (upload.kind === "video") {
    return upload.status === "reading" ? upload.progress : 1;
  }

  return upload.status === "queued" ? 0 : 1;
}

/** Why a video gave nothing to review, if it didn't. */
function videoProblem(
  video: VideoState,
  screenshots: ScreenshotState[],
): VideoProblem | null {
  if (video.status === "unsupported" || video.status === "failed") {
    return video.status;
  }

  const hasFrames = screenshots.some(
    ({ video: frame }) => frame?.upload === video.id,
  );

  if (video.status === "done" && !hasFrames) {
    return "noList";
  }

  return null;
}

/**
 * Reads screenshots, recordings and shared screens, and keeps the counts of
 * `items` found in them, with the user's corrections.
 */
export function useInventoryScan(
  items: ScopedItem[],
  /** Where the scan runs, for analytics */
  context: "scanner" | "bond",
) {
  const t = useTranslations();

  const [screenshots, setScreenshots] = useState<ScreenshotState[]>([]);
  const [videos, setVideos] = useState<VideoState[]>([]);
  const [catalog, setCatalog] = useState<ItemIconCatalog | null>(null);
  const [edits, setEdits] = useState<Edits>({});
  const [viewed, setViewed] = useState<ViewedScreenshot | null>(null);
  const [confirmed, setConfirmed] = useState<ReadonlySet<string>>(new Set());

  const client = useRef<InventoryScanClient | null>(null);
  const urls = useRef(new Set<string>());
  const readers = useRef(new Map<string, AbortController>());

  // Ends the reading of a shared screen without discarding it
  const stops = useRef(new Map<string, AbortController>());
  const nextOrder = useRef(0);

  // Frames are added in batches: rendering the page after each one slows the
  // video down, which then skips frames
  const queuedFrames = useRef<ScreenshotState[]>([]);
  const frameFlush = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scanTrackedRef = useRef(false);

  useEffect(() => {
    const ownedUrls = urls.current;
    const ownedReaders = readers.current;

    return () => {
      for (const reader of ownedReaders.values()) {
        reader.abort();
      }

      client.current?.dispose();
      client.current = null;

      for (const url of ownedUrls) {
        URL.revokeObjectURL(url);
      }

      ownedUrls.clear();
    };
  }, []);

  function update(id: string, changes: Partial<ScreenshotState>) {
    setScreenshots((current) =>
      current.map((screenshot) =>
        screenshot.id === id
          ? {
              ...screenshot,
              ...changes,
            }
          : screenshot,
      ),
    );
  }

  function updateVideo(id: string, changes: Partial<VideoState>) {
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

  function flushFrames() {
    if (frameFlush.current) {
      clearTimeout(frameFlush.current);
      frameFlush.current = null;
    }

    const frames = queuedFrames.current;

    queuedFrames.current = [];

    if (frames.length > 0) {
      setScreenshots((current) => [
        ...current,
        ...frames,
      ]);
    }
  }

  function queueFrame(frame: ScreenshotState) {
    queuedFrames.current.push(frame);
    frameFlush.current ??= setTimeout(flushFrames, FRAME_BATCH_DELAY);
  }

  async function readVideo({ id, name, source, order }: VideoState) {
    client.current ??= new InventoryScanClient();

    const scanner = client.current;
    const reader = new AbortController();
    const stop = new AbortController();

    readers.current.set(id, reader);
    stops.current.set(id, stop);

    async function onFrame(frame: ImageBitmap, time: number) {
      const result = await scanner.scan(frame, {
        keepImage: true,
      });

      if (!result.screenshot || !result.image || reader.signal.aborted) {
        return;
      }

      const url = URL.createObjectURL(result.image);

      urls.current.add(url);

      queueFrame({
        id: uuid(),
        file: result.image,
        name: t("tools.inventoryScanner.label.frameName", {
          name,
          time: formatVideoTime(time),
        }),
        url,
        status: "done",
        result,
        order,
        video: {
          upload: id,
          time,
        },
      });
    }

    try {
      if (source.kind === "file") {
        setCatalog(await scanner.load());

        await readVideoFrames(source.file, {
          signal: reader.signal,
          onProgress: (progress) =>
            updateVideo(id, {
              progress,
            }),
          onFrame,
        });
      } else {
        scanner.load().then(setCatalog, () => {});

        await readScreenFrames(source.stream, {
          signal: reader.signal,
          stop: stop.signal,
          onFrame,
        });
      }

      flushFrames();

      updateVideo(id, {
        status: "done",
        progress: 1,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      console.error(error);

      updateVideo(id, {
        status:
          error instanceof UnsupportedVideoError ? "unsupported" : "failed",
      });
    } finally {
      readers.current.delete(id);
      stops.current.delete(id);

      if (source.kind === "screen") {
        for (const track of source.stream.getTracks()) {
          track.stop();
        }
      }
    }
  }

  async function shareScreen() {
    if (uploads.length >= MAX_UPLOADS) {
      toast.error(
        t("tools.inventoryScanner.input.tooMany", {
          max: MAX_UPLOADS,
        }),
      );

      return;
    }

    let stream: MediaStream;

    try {
      stream = await requestScreen();
    } catch (error) {
      // Closing the picker is a NotAllowedError too
      if (
        !(error instanceof DOMException && error.name === "NotAllowedError")
      ) {
        console.error(error);
        toast.error(t("tools.inventoryScanner.share.failed"));
      }

      return;
    }

    const video: VideoState = {
      id: uuid(),
      name: t("tools.inventoryScanner.share.name"),
      source: {
        kind: "screen",
        stream,
      },
      order: nextOrder.current++,
      status: "reading",
      progress: 0,
    };

    setVideos((current) => [
      ...current,
      video,
    ]);

    void readVideo(video);
  }

  function stopSharing() {
    for (const video of videos) {
      if (isLive(video)) {
        stops.current.get(video.id)?.abort();
      }
    }
  }

  async function scan({ id, file }: ScreenshotState) {
    client.current ??= new InventoryScanClient();

    try {
      setCatalog(await client.current.load());

      update(id, {
        status: "done",
        result: await client.current.scan(file),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      console.error(error);

      update(id, {
        status: "failed",
      });
    }
  }

  function add(files: File[]) {
    const accepted = files.slice(0, MAX_UPLOADS - uploads.length);

    if (accepted.length < files.length) {
      toast.error(
        t("tools.inventoryScanner.input.tooMany", {
          max: MAX_UPLOADS,
        }),
      );
    }

    const added: ScreenshotState[] = [];
    const addedVideos: VideoState[] = [];

    for (const file of accepted) {
      const url = URL.createObjectURL(file);
      const order = nextOrder.current++;

      urls.current.add(url);

      if (isVideoFile(file)) {
        addedVideos.push({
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
        });
      } else {
        added.push({
          id: uuid(),
          file,
          name: file.name,
          url,
          status: "queued",
          result: null,
          order,
        });
      }
    }

    setScreenshots((current) => [
      ...current,
      ...added,
    ]);

    setVideos((current) => [
      ...current,
      ...addedVideos,
    ]);

    for (const screenshot of added) {
      void scan(screenshot);
    }

    for (const video of addedVideos) {
      void readVideo(video);
    }
  }

  function release(removed: (ScreenshotState | VideoState)[]) {
    for (const upload of removed) {
      const url = objectUrlOf(upload);

      if (url) {
        URL.revokeObjectURL(url);
        urls.current.delete(url);
      }
    }
  }

  /** Removes a screenshot, or a video with its frames. */
  function remove(id: string) {
    function isRemoved(screenshot: ScreenshotState) {
      return screenshot.id === id || screenshot.video?.upload === id;
    }

    readers.current.get(id)?.abort();

    queuedFrames.current = queuedFrames.current.filter(
      (frame) => frame.video?.upload !== id,
    );

    release([
      ...screenshots.filter(isRemoved),
      ...videos.filter((video) => video.id === id),
    ]);

    setScreenshots((current) =>
      current.filter((screenshot) => !isRemoved(screenshot)),
    );

    setVideos((current) => current.filter((video) => video.id !== id));
  }

  function clear() {
    for (const reader of readers.current.values()) {
      reader.abort();
    }

    queuedFrames.current = [];

    release([
      ...screenshots,
      ...videos,
    ]);

    setVideos([]);

    client.current?.dispose();
    client.current = null;

    setScreenshots([]);
    setEdits({});
    setConfirmed(new Set());
  }

  function edit(key: string, value: string) {
    setEdits((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function confirm({ key, count }: InventoryEntry) {
    edit(key, String(count));
    setConfirmed((current) => new Set(current).add(key));
  }

  const uploads = [
    ...screenshots
      .filter(({ video }) => !video)
      .map(
        (screenshot): Upload => ({
          kind: "screenshot",
          ...screenshot,
        }),
      ),
    ...videos.map(
      (video): Upload => ({
        kind: "video",
        ...video,
        lastFrame:
          screenshots.findLast(({ video: frame }) => frame?.upload === video.id)
            ?.url ?? null,
      }),
    ),
  ].sort((a, b) => a.order - b.order);

  const live = videos.some(isLive);

  const batch = uploads.filter(
    (upload) => upload.kind !== "video" || upload.source.kind === "file",
  );

  const pending = batch.filter((upload) =>
    upload.kind === "video"
      ? upload.status === "reading"
      : upload.status === "queued",
  ).length;

  const finished = pending === 0 && screenshots.length > 0;

  const progress = batch.reduce(
    (total, upload) => total + uploadProgress(upload),
    0,
  );

  /** How a screenshot or frame is referred to, by the numbers of the uploads. */
  function label(index: number) {
    const screenshot = screenshots[index];

    if (!screenshot) {
      return "";
    }

    const upload = screenshot.video?.upload ?? screenshot.id;
    const number = uploads.findIndex(({ id }) => id === upload) + 1;

    if (!screenshot.video) {
      return t("tools.inventoryScanner.label.screenshot", {
        number,
      });
    }

    const screen =
      videos.find(({ id }) => id === upload)?.source.kind === "screen";

    return t(
      screen
        ? "tools.inventoryScanner.label.screenFrame"
        : "tools.inventoryScanner.label.frame",
      {
        number,
        time: formatVideoTime(screenshot.video.time),
      },
    );
  }

  const inventory = useMemo(
    () =>
      catalog && finished
        ? mergeScreenshots(
            screenshots.map(({ result }) => result?.screenshot ?? null),
            catalog,
          )
        : null,
    [
      catalog,
      finished,
      screenshots,
    ],
  );

  const entries = useMemo(
    () => buildEntries(items, inventory, edits),
    [
      items,
      inventory,
      edits,
    ],
  );

  // Items still being edited stay in the list until they're confirmed
  const toCheck = entries.filter(
    ({ scanned, key }) =>
      scanned && (scanned.uncertain || scanned.conflict) && !confirmed.has(key),
  );

  const unknown = entries.filter(
    ({ item, count, edited }) =>
      count === null && !edited && inventory?.parcelTypes.has(item.parcelType),
  );

  // Items were read, but none of them are ones the scanner keeps
  const nothingSupported =
    inventory !== null &&
    inventory.items.length > 0 &&
    entries.every(({ scanned }) => scanned === null);

  const failed = screenshots.filter(
    ({ status, result }) =>
      status === "failed" || (status === "done" && !result?.screenshot),
  ).length;

  const failedVideos = videos.flatMap((video) => {
    const problem = videoProblem(video, screenshots);

    return problem
      ? [
          {
            video,
            problem,
          },
        ]
      : [];
  });

  useEffect(() => {
    if (!inventory || live) {
      scanTrackedRef.current = false;

      return;
    }

    if (scanTrackedRef.current) {
      return;
    }

    scanTrackedRef.current = true;

    track("inventory_scan_completed", {
      context,
      screenshot_count: screenshots.filter(({ video }) => !video).length,
      video_count: videos.filter(({ source }) => source.kind === "file").length,
      screen_share_count: videos.filter(
        ({ source }) => source.kind === "screen",
      ).length,
      frame_count: screenshots.filter(({ video }) => video).length,
      failed_count: failed,
      failed_video_count: failedVideos.length,
      item_count: inventory.items.length,
      recognized_count: entries.filter(({ scanned }) => scanned).length,
      to_check_count: toCheck.length,
      unknown_count: unknown.length,
      read_nothing: inventory.items.length === 0 || nothingSupported,
    });
  }, [
    context,
    inventory,
    live,
    screenshots,
    videos,
    failed,
    failedVideos,
    entries,
    toCheck,
    unknown,
    nothingSupported,
  ]);

  function viewEntry({ scanned }: InventoryEntry) {
    if (scanned) {
      setViewed({
        id: screenshots[scanned.source.screenshot].id,
        rect: scanned.source.cell.rect,
      });
    }
  }

  function viewScreenshot(index: number | null) {
    const screenshot = index === null ? undefined : screenshots[index];

    if (screenshot) {
      setViewed({
        id: screenshot.id,
      });
    }
  }

  function viewUpload(id: string) {
    const screenshot = screenshots.find(
      (candidate) => candidate.id === id || candidate.video?.upload === id,
    );

    if (screenshot) {
      setViewed({
        id: screenshot.id,
      });
    }
  }

  return {
    screenshots,
    uploads,
    live,
    batch,
    pending,
    finished,
    progress,
    inventory,
    entries,
    toCheck,
    unknown,
    nothingSupported,
    failed,
    failedVideos,
    viewed,
    setViewed,
    add,
    shareScreen,
    stopSharing,
    remove,
    clear,
    edit,
    confirm,
    label,
    viewEntry,
    viewScreenshot,
    viewUpload,
  };
}
