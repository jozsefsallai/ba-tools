"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { v4 as uuid } from "uuid";
import {
  buildEntries,
  type Edits,
  type InventoryEntry,
  type ScreenshotState,
  type Upload,
} from "@/app/[locale]/inventory-scanner/_lib/entries";
import type { ViewedScreenshot } from "@/components/common/screenshot-viewer";
import { useScanVideos, type VideoFrame } from "@/hooks/use-scan-videos";
import { track } from "@/lib/analytics/posthog.client";
import type { ItemIconCatalog } from "@/lib/inventory-scan/catalog-format";
import { InventoryScanClient } from "@/lib/inventory-scan/client";
import { mergeScreenshots } from "@/lib/inventory-scan/merge";
import type { ScopedItem } from "@/lib/inventory-scan/scope";
import { isAbortError } from "@/lib/scan-video/video";
import {
  formatVideoTime,
  isVideoFile,
  videoProblem,
} from "@/lib/scan-video/video-state";
import { closeImage } from "@/lib/scan-worker-pool";

const MAX_UPLOADS = 100;

// How long scanned frames of a video wait to be shown together, in ms
const FRAME_BATCH_DELAY = 1000;

export type InventoryScan = ReturnType<typeof useInventoryScan>;

/** How much of an upload has been read, with videos counting by how far. */
function uploadProgress(upload: Upload) {
  if (upload.kind === "video") {
    return upload.status === "reading" ? upload.progress : 1;
  }

  return upload.status === "queued" ? 0 : 1;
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
  const [catalog, setCatalog] = useState<ItemIconCatalog | null>(null);
  const [edits, setEdits] = useState<Edits>({});
  const [viewed, setViewed] = useState<ViewedScreenshot | null>(null);
  const [confirmed, setConfirmed] = useState<ReadonlySet<string>>(new Set());

  const client = useRef<InventoryScanClient | null>(null);
  const urls = useRef(new Set<string>());
  const nextOrder = useRef(0);

  // Frames are added in batches: rendering the page after each one slows the
  // video down, which then skips frames
  const queuedFrames = useRef<ScreenshotState[]>([]);
  const frameFlush = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scanTrackedRef = useRef(false);

  const videoScan = useScanVideos({
    sampler: "list",
    load: loadScanner,
    onFrame: readFrame,
    onEnd: flushFrames,
  });

  const { videos, live } = videoScan;

  useEffect(() => {
    const ownedUrls = urls.current;

    return () => {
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

  async function loadScanner() {
    client.current ??= new InventoryScanClient();

    setCatalog(await client.current.load());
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

  async function readFrame({
    video,
    image,
    time,
    signal,
  }: VideoFrame): Promise<undefined> {
    if (signal.aborted) {
      closeImage(image);

      return;
    }

    client.current ??= new InventoryScanClient();

    const result = await client.current.scan(image, {
      keepImage: true,
    });

    if (!result.screenshot || !result.image || signal.aborted) {
      return;
    }

    const url = URL.createObjectURL(result.image);

    urls.current.add(url);

    queueFrame({
      id: uuid(),
      file: result.image,
      name: t("tools.inventoryScanner.label.frameName", {
        name: video.name,
        time: formatVideoTime(time),
      }),
      url,
      status: "done",
      result,
      order: video.order,
      video: {
        upload: video.id,
        time,
      },
    });
  }

  function rejectMore() {
    toast.error(
      t("tools.inventoryScanner.input.tooMany", {
        max: MAX_UPLOADS,
      }),
    );
  }

  async function shareScreen() {
    if (uploads.length >= MAX_UPLOADS) {
      rejectMore();

      return;
    }

    await videoScan.share(() => nextOrder.current++);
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
      if (isAbortError(error)) {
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
      rejectMore();
    }

    const added: ScreenshotState[] = [];

    const addedVideos: {
      file: File;
      order: number;
    }[] = [];

    for (const file of accepted) {
      const order = nextOrder.current++;

      if (isVideoFile(file)) {
        addedVideos.push({
          file,
          order,
        });
      } else {
        const url = URL.createObjectURL(file);

        urls.current.add(url);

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

    for (const screenshot of added) {
      void scan(screenshot);
    }

    videoScan.add(addedVideos);
  }

  function release(removed: ScreenshotState[]) {
    for (const { url } of removed) {
      URL.revokeObjectURL(url);
      urls.current.delete(url);
    }
  }

  /** Removes a screenshot, or a video with its frames. */
  function remove(id: string) {
    function isRemoved(screenshot: ScreenshotState) {
      return screenshot.id === id || screenshot.video?.upload === id;
    }

    videoScan.remove(id);

    release(
      [
        ...screenshots,
        ...queuedFrames.current,
      ].filter(isRemoved),
    );

    queuedFrames.current = queuedFrames.current.filter(
      (frame) => !isRemoved(frame),
    );

    setScreenshots((current) =>
      current.filter((screenshot) => !isRemoved(screenshot)),
    );
  }

  function clear() {
    videoScan.clear();

    release(screenshots);
    release(queuedFrames.current);
    queuedFrames.current = [];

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
    const problem = videoProblem(
      video,
      screenshots.some(({ video: frame }) => frame?.upload === video.id),
    );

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
    stopSharing: videoScan.stopSharing,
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
