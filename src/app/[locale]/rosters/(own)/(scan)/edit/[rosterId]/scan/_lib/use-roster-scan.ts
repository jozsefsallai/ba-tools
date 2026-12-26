"use client";

import { useTranslations } from "next-intl";
import { startTransition, useEffect, useRef, useState } from "react";
import { v4 as uuid } from "uuid";
import type { RosterReading } from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scanned-students";
import type { ScanInputUpload } from "@/components/common/scan-input";
import { useScanVideos, type VideoFrame } from "@/hooks/use-scan-videos";
import type { RosterScanClient } from "@/lib/roster-scan/client";
import {
  hasSameValues,
  type RecordedStudent,
  RosterRecording,
} from "@/lib/roster-scan/recording";
import { isAbortError } from "@/lib/scan-video/video";
import {
  formatVideoTime,
  isVideoFile,
  type VideoState,
  videoProblem,
} from "@/lib/scan-video/video-state";
import { closeImage } from "@/lib/scan-worker-pool";

// In ms. Rendering the page after each frame slows the video down, which then skips
// frames
const FRAME_BATCH_DELAY = 1000;

// The last frames are still being read when a recording has played to its end
const MAX_UNFINISHED_PROGRESS = 0.99;

type RecordingState = {
  video: VideoState;
  recording: RosterRecording;
  isStale: boolean;
};

type ShownImage = {
  image: Blob;
  url: string;
};

async function createScanClient() {
  const { RosterScanClient } = await import("@/lib/roster-scan/client");

  return new RosterScanClient();
}

function compareReadings(a: RosterReading, b: RosterReading) {
  return a.order - b.order || (a.video?.time ?? 0) - (b.video?.time ?? 0);
}

function readingId(video: VideoState, { key }: RecordedStudent) {
  return `${video.id}:${key}`;
}

function showsTheSame(a: RosterReading, b: RosterReading) {
  return (
    a.scan !== null &&
    b.scan !== null &&
    a.scan.studentId === b.scan.studentId &&
    hasSameValues(a.scan.values, b.scan.values)
  );
}

export function isUnreadable({ status, scan }: RosterReading) {
  return status === "failed" || (status === "done" && !scan);
}

export function useRosterScan() {
  const t = useTranslations();

  // Screenshots, and one frame of each student in a video
  const [readings, setReadings] = useState<RosterReading[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);

  const client = useRef<Promise<RosterScanClient> | null>(null);
  const nextOrder = useRef(0);

  const urls = useRef(new Map<string, string>());

  const recordings = useRef(new Map<string, RecordingState>());

  const shownImages = useRef(new Map<string, ShownImage>());

  // Later frames of a video would add these students again
  const removed = useRef(new Set<string>());

  const frameFlush = useRef<ReturnType<typeof setTimeout> | null>(null);

  const videoScan = useScanVideos({
    load: loadScanner,
    onFrame: readFrame,
    onEnd: flushFrames,
    sampler: "studentPage",
  });

  const { videos } = videoScan;

  function dispose() {
    void client.current?.then((scanner) => scanner.dispose());
    client.current = null;

    if (frameFlush.current) {
      clearTimeout(frameFlush.current);
      frameFlush.current = null;
    }

    for (const url of urls.current.values()) {
      URL.revokeObjectURL(url);
    }

    for (const { url } of shownImages.current.values()) {
      URL.revokeObjectURL(url);
    }

    urls.current.clear();
    shownImages.current.clear();
    recordings.current.clear();
    removed.current.clear();
  }

  useEffect(() => dispose, []);

  async function loadScanner() {
    client.current ??= createScanClient();

    try {
      const scanner = await client.current;

      await scanner.load();
      setLoadFailed(false);

      return scanner;
    } catch (error) {
      if (!isAbortError(error)) {
        setLoadFailed(true);
      }

      throw error;
    }
  }

  function update(id: string, changes: Partial<RosterReading>) {
    setReadings((current) =>
      current.map((reading) =>
        reading.id === id
          ? {
              ...reading,
              ...changes,
            }
          : reading,
      ),
    );
  }

  async function read(id: string, file: File) {
    try {
      const scanner = await loadScanner();
      const { scan } = await scanner.scan(file);

      update(id, {
        status: "done",
        scan,
        studentId: scan?.studentId ?? null,
      });
    } catch (error) {
      if (!isAbortError(error)) {
        console.error(error);

        update(id, {
          status: "failed",
        });
      }
    }
  }

  function recordingOf(video: VideoState) {
    const known = recordings.current.get(video.id);

    if (known) {
      return known;
    }

    const state: RecordingState = {
      video,
      recording: new RosterRecording(),
      isStale: false,
    };

    recordings.current.set(video.id, state);

    return state;
  }

  async function readFrame({
    video,
    image: frame,
    time,
    settled,
    signal,
  }: VideoFrame) {
    if (signal.aborted) {
      closeImage(frame);

      return;
    }

    const scanner = await loadScanner().catch((error) => {
      closeImage(frame);
      throw error;
    });

    const { scan, image } = await scanner.scan(frame, true);

    if (signal.aborted) {
      return;
    }

    const state = recordingOf(video);

    state.isStale = true;

    if (!scan || !image) {
      state.recording.addGap(time);

      return;
    }

    state.recording.add({
      time,
      scan,
      settled,
      image,
    });

    frameFlush.current ??= setTimeout(
      () => startTransition(flushFrames),
      FRAME_BATCH_DELAY,
    );

    return scan;
  }

  function showImage(id: string, image: Blob) {
    const shown = shownImages.current.get(id);

    if (shown?.image === image) {
      return shown.url;
    }

    if (shown) {
      URL.revokeObjectURL(shown.url);
    }

    const url = URL.createObjectURL(image);

    shownImages.current.set(id, {
      image,
      url,
    });

    return url;
  }

  function toReading(
    video: VideoState,
    student: RecordedStudent,
  ): RosterReading {
    const { time, firstTime, scan, image } = student;
    const id = readingId(video, student);

    return {
      id,
      name: t("tools.inventoryScanner.label.frameName", {
        name: video.name,
        time: formatVideoTime(time),
      }),
      url: showImage(id, image),
      status: "done",
      scan,
      studentId: scan.studentId,
      edits: {},
      checked: false,
      order: video.order,
      video: {
        upload: video.id,
        time,
        firstTime,
      },
    };
  }

  function flushFrames() {
    if (frameFlush.current) {
      clearTimeout(frameFlush.current);
      frameFlush.current = null;
    }

    for (const state of recordings.current.values()) {
      if (!state.isStale) {
        continue;
      }

      const { video, recording } = state;

      const students = recording
        .students()
        .filter((student) => !removed.current.has(readingId(video, student)))
        .map((student) => toReading(video, student));

      state.isStale = false;
      releaseFrames(video.id, new Set(students.map(({ id }) => id)));

      setReadings((current) => {
        const known = new Map(
          current.map((reading) => [
            reading.id,
            reading,
          ]),
        );

        return [
          ...current.filter(({ video: frame }) => frame?.upload !== video.id),
          ...students.map((reading) => {
            const before = known.get(reading.id);

            if (!before) {
              return reading;
            }

            // Corrections stay, but the user only confirmed what they saw
            return {
              ...reading,
              edits: before.edits,
              checked: before.checked && showsTheSame(before, reading),
              studentId:
                before.studentId === before.scan?.studentId
                  ? reading.studentId
                  : before.studentId,
            };
          }),
        ].sort(compareReadings);
      });
    }
  }

  function add(files: File[]) {
    const added: RosterReading[] = [];

    const addedVideos: {
      file: File;
      order: number;
    }[] = [];

    for (const file of files) {
      const order = nextOrder.current++;

      if (isVideoFile(file)) {
        addedVideos.push({
          file,
          order,
        });

        continue;
      }

      const id = uuid();
      const url = URL.createObjectURL(file);

      urls.current.set(id, url);

      added.push({
        id,
        name: file.name,
        url,
        status: "reading",
        scan: null,
        studentId: null,
        edits: {},
        checked: false,
        order,
      });

      void read(id, file);
    }

    setReadings((current) => [
      ...current,
      ...added,
    ]);

    videoScan.add(addedVideos);
  }

  function edit(id: string, changes: RosterReading["edits"]) {
    setReadings((current) =>
      current.map((reading) =>
        reading.id === id
          ? {
              ...reading,
              edits: {
                ...reading.edits,
                ...changes,
              },
            }
          : reading,
      ),
    );
  }

  function confirm(ids: string[]) {
    const confirmed = new Set(ids);

    setReadings((current) =>
      current.map((reading) =>
        confirmed.has(reading.id)
          ? {
              ...reading,
              checked: true,
            }
          : reading,
      ),
    );
  }

  function settle(ids: string[]) {
    const settled = new Set(ids);

    setReadings((current) =>
      current.map((reading) => {
        if (!reading.scan || !settled.has(reading.id)) {
          return reading;
        }

        return {
          ...reading,
          edits: {},
          scan: {
            ...reading.scan,
            values: {
              ...reading.scan.values,
              ...reading.edits,
            },
          },
        };
      }),
    );
  }

  function release(id: string) {
    const url = urls.current.get(id) ?? shownImages.current.get(id)?.url;

    if (url) {
      URL.revokeObjectURL(url);
    }

    urls.current.delete(id);
    shownImages.current.delete(id);
  }

  function releaseFrames(videoId: string, keep?: Set<string>) {
    for (const id of shownImages.current.keys()) {
      if (id.startsWith(`${videoId}:`) && !keep?.has(id)) {
        release(id);
      }
    }
  }

  function remove(id: string) {
    function isRemoved(reading: RosterReading) {
      return reading.id === id || reading.video?.upload === id;
    }

    videoScan.remove(id);
    recordings.current.delete(id);
    removed.current.add(id);

    release(id);
    releaseFrames(id);

    setReadings((current) => current.filter((reading) => !isRemoved(reading)));
  }

  function clear() {
    videoScan.clear();
    dispose();
    setReadings([]);
    setLoadFailed(false);
  }

  const screenshots = readings.filter(({ video }) => !video);

  const readingVideo = videos.some(({ status }) => status === "reading");

  const uploads = [
    ...screenshots.map((reading) => ({
      order: reading.order,
      upload: {
        kind: "screenshot",
        id: reading.id,
        name: reading.name,
        url: reading.url,
        reading: reading.status === "reading",
        problem: isUnreadable(reading)
          ? t("tools.inventoryScanner.input.failed")
          : null,
      } satisfies ScanInputUpload,
    })),
    ...videos.map((video) => {
      const problem = videoProblem(video, true);

      return {
        order: video.order,
        upload: {
          ...video,
          kind: "video",
          reading: false,
          problem:
            problem && problem !== "empty"
              ? t(`tools.inventoryScanner.warnings.video.${problem}`)
              : null,
          lastFrame:
            readings.findLast(({ video: frame }) => frame?.upload === video.id)
              ?.url ?? null,
        } satisfies ScanInputUpload,
      };
    }),
  ].sort((a, b) => a.order - b.order);

  // Shared screens have no end
  const progress = [
    ...screenshots.map(({ status }) => (status === "reading" ? 0 : 1)),
    ...videos
      .filter(({ source }) => source.kind === "file")
      .map((video) =>
        video.status === "reading"
          ? Math.min(video.progress, MAX_UNFINISHED_PROGRESS)
          : 1,
      ),
  ];

  const failedVideos = videos.flatMap((video) => {
    const problem = videoProblem(
      video,
      readings.some(({ video: frame }) => frame?.upload === video.id),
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

  function label({ id, video }: RosterReading) {
    const uploadId = video?.upload ?? id;
    const number =
      uploads.findIndex(({ upload }) => upload.id === uploadId) + 1;

    if (!video) {
      return t("tools.inventoryScanner.label.screenshot", {
        number,
      });
    }

    const isScreen =
      videos.find((candidate) => candidate.id === uploadId)?.source.kind ===
      "screen";

    return t(
      isScreen
        ? "tools.inventoryScanner.label.screenFrame"
        : "tools.inventoryScanner.label.frame",
      {
        number,
        time: formatVideoTime(video.time),
      },
    );
  }

  return {
    readings,
    uploads: uploads.map(({ upload }) => upload),
    progress,
    reading:
      readingVideo || screenshots.some(({ status }) => status === "reading"),
    readingVideo,
    loadFailed,
    failedVideos,
    label,
    add,
    shareScreen: () => videoScan.share(() => nextOrder.current++),
    stopSharing: videoScan.stopSharing,
    selectStudent: (id: string, studentId: string) =>
      update(id, {
        studentId,
      }),
    edit,
    confirm,
    settle,
    remove,
    clear,
  };
}
