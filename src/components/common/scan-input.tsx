"use client";

import {
  FilmIcon,
  LoaderCircleIcon,
  MonitorIcon,
  MonitorUpIcon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { ScreenshotDropZone } from "@/components/common/screenshot-drop-zone";
import { Button } from "@/components/ui/button";
import { canShareScreen, readsInBackground } from "@/lib/scan-video/screen";
import {
  isLive,
  isVideoFile,
  type VideoState,
} from "@/lib/scan-video/video-state";
import { cn } from "@/lib/utils";

const INPUT_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "video/mp4",
  "video/quicktime",
  "video/webm",
];

export type VideoUpload = VideoState & {
  kind: "video";
  /** Shown for a shared screen once it ends */
  lastFrame: string | null;
};

type ScreenshotUpload = {
  kind: "screenshot";
  id: string;
  name: string;
  url: string;
};

export type ScanInputUpload = (ScreenshotUpload | VideoUpload) & {
  /** Only for screenshots */
  reading: boolean;
  problem: string | null;
  needsCheck?: boolean;
};

type UploadTileProps = {
  upload: ScanInputUpload;
  /** What other messages call the upload */
  number: number;
  onView: (id: string) => void;
  onRemove: (id: string) => void;
};

type ScreenShareProps = {
  sharing: boolean;
  shareText: string;
  liveText: string;
  onShare: () => void;
  onStopSharing: () => void;
};

type ScanInputProps = Omit<ScreenShareProps, "sharing"> &
  Pick<UploadTileProps, "onView" | "onRemove"> & {
    uploads: ScanInputUpload[];
    onAdd: (files: File[]) => void;
    onClear: () => void;
  };

function noSubscription() {
  return () => {};
}

function useCanShareScreen() {
  return useSyncExternalStore(noSubscription, canShareScreen, () => false);
}

function LivePreview({ stream }: { stream: MediaStream }) {
  return (
    <video
      ref={(video) => {
        if (video && video.srcObject !== stream) {
          video.srcObject = stream;
        }
      }}
      autoPlay
      muted
      playsInline
      className="aspect-video w-full bg-black object-contain"
    />
  );
}

function UploadPreview({
  upload,
  dimmed,
}: {
  upload: ScanInputUpload;
  dimmed: boolean;
}) {
  const className = cn(
    "aspect-video w-full object-cover",
    dimmed && "opacity-40",
  );

  if (upload.kind === "screenshot") {
    return (
      <img
        src={upload.url}
        alt=""
        loading="lazy"
        decoding="async"
        className={className}
      />
    );
  }

  if (upload.source.kind === "file") {
    return (
      <video
        src={upload.source.url}
        muted
        playsInline
        preload="metadata"
        className={cn(className, "bg-black")}
      />
    );
  }

  if (isLive(upload)) {
    return <LivePreview stream={upload.source.stream} />;
  }

  if (upload.lastFrame) {
    return <img src={upload.lastFrame} alt="" className={className} />;
  }

  return (
    <span className="bg-muted flex aspect-video w-full items-center justify-center">
      <MonitorIcon className="text-muted-foreground size-5" />
    </span>
  );
}

function UploadKindIcon({ upload }: { upload: ScanInputUpload }) {
  const t = useTranslations();

  if (upload.kind !== "video") {
    return null;
  }

  if (upload.source.kind === "screen") {
    return (
      <MonitorIcon
        className="size-3"
        aria-label={t("tools.inventoryScanner.share.name")}
      />
    );
  }

  return (
    <FilmIcon
      className="size-3"
      aria-label={t("tools.inventoryScanner.input.video")}
    />
  );
}

function UploadTile({ upload, number, onView, onRemove }: UploadTileProps) {
  const t = useTranslations();

  const { problem, needsCheck } = upload;
  const live = upload.kind === "video" && isLive(upload);

  const busy =
    upload.kind === "video"
      ? upload.status === "reading" && !live
      : upload.reading;

  return (
    <li
      className={cn(
        "relative overflow-hidden rounded-md border",
        needsCheck && "border-amber-500",
        problem && "border-destructive dark:border-red-400",
      )}
      title={problem ?? upload.name}
    >
      <button
        type="button"
        onClick={() => onView(upload.id)}
        aria-label={t("tools.inventoryScanner.viewer.open", {
          name: upload.name,
        })}
        className="focus-visible:ring-ring block w-full cursor-zoom-in focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
      >
        <UploadPreview upload={upload} dimmed={Boolean(problem) || busy} />
      </button>

      <span
        aria-hidden
        className="bg-background/85 pointer-events-none absolute bottom-0.5 left-0.5 flex items-center gap-1 rounded px-1 text-xs leading-4 font-medium tabular-nums"
      >
        {live && (
          <span className="size-1.5 animate-pulse rounded-full bg-red-500" />
        )}

        <UploadKindIcon upload={upload} />

        {number}
      </span>

      {busy &&
        (upload.kind === "video" ? (
          <span className="pointer-events-none absolute inset-0 m-auto flex items-center justify-center text-sm font-semibold tabular-nums">
            {t("tools.inventoryScanner.input.videoProgress", {
              percent: Math.floor(upload.progress * 100),
            })}
          </span>
        ) : (
          <LoaderCircleIcon className="pointer-events-none absolute inset-0 m-auto size-5 animate-spin" />
        ))}

      {problem && (
        <TriangleAlertIcon className="text-destructive dark:text-red-400 pointer-events-none absolute inset-0 m-auto size-5" />
      )}

      <button
        type="button"
        onClick={() => onRemove(upload.id)}
        aria-label={t("tools.inventoryScanner.input.remove")}
        className="bg-background/80 hover:bg-background absolute top-0.5 right-0.5 cursor-pointer rounded p-0.5"
      >
        <XIcon className="size-3.5" />
      </button>
    </li>
  );
}

function ScreenShare({
  sharing,
  shareText,
  liveText,
  onShare,
  onStopSharing,
}: ScreenShareProps) {
  const t = useTranslations();

  return (
    <div className="flex flex-col gap-1.5">
      {sharing ? (
        <Button variant="outline" onClick={onStopSharing}>
          <span
            aria-hidden
            className="size-2 animate-pulse rounded-full bg-red-500"
          />

          {t("tools.inventoryScanner.share.stop")}
        </Button>
      ) : (
        <Button variant="outline" onClick={onShare}>
          <MonitorUpIcon />
          {t("tools.inventoryScanner.share.start")}
        </Button>
      )}

      <p className="text-muted-foreground text-sm">
        {sharing ? liveText : shareText}
      </p>

      {sharing && !readsInBackground() && (
        <p className="text-sm font-medium">
          {t("tools.inventoryScanner.share.keepVisible")}
        </p>
      )}
    </div>
  );
}

export function ScanInput({
  uploads,
  shareText,
  liveText,
  onAdd,
  onShare,
  onStopSharing,
  onView,
  onRemove,
  onClear,
}: ScanInputProps) {
  const t = useTranslations();

  const canShare = useCanShareScreen();

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <ScreenshotDropZone
        label={t("tools.inventoryScanner.input.add")}
        hint={t("tools.inventoryScanner.input.private")}
        types={INPUT_TYPES}
        accepts={isVideoFile}
        compact={uploads.length > 0}
        onAdd={onAdd}
      />

      {canShare && (
        <ScreenShare
          sharing={uploads.some(
            (upload) => upload.kind === "video" && isLive(upload),
          )}
          shareText={shareText}
          liveText={liveText}
          onShare={onShare}
          onStopSharing={onStopSharing}
        />
      )}

      {uploads.length > 0 && (
        <div className="flex flex-col gap-2">
          <ul className="grid max-h-80 grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-1.5 overflow-y-auto">
            {uploads.map((upload, index) => (
              <UploadTile
                key={upload.id}
                upload={upload}
                number={index + 1}
                onView={onView}
                onRemove={onRemove}
              />
            ))}
          </ul>

          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground self-start"
            onClick={onClear}
          >
            {t("tools.inventoryScanner.input.clear")}
          </Button>
        </div>
      )}
    </div>
  );
}
