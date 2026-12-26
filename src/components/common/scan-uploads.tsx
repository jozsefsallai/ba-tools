"use client";

import {
  FilmIcon,
  LoaderCircleIcon,
  MonitorIcon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { isLive, type VideoState } from "@/lib/scan-video/video-state";
import { cn } from "@/lib/utils";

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

export type ScanUpload = (ScreenshotUpload | VideoUpload) & {
  /** Only for screenshots */
  reading: boolean;
  problem: string | null;
  needsCheck?: boolean;
};

type UploadTileProps = {
  upload: ScanUpload;
  number: number;
  onView: (id: string) => void;
  onRemove: (id: string) => void;
};

type ScanUploadListProps = Pick<UploadTileProps, "onView" | "onRemove"> & {
  uploads: ScanUpload[];
  onClear: () => void;
};

export function LivePreview({ stream }: { stream: MediaStream }) {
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
  upload: ScanUpload;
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

function UploadKindIcon({ upload }: { upload: ScanUpload }) {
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

export function ScanUploadList({
  uploads,
  onView,
  onRemove,
  onClear,
}: ScanUploadListProps) {
  const t = useTranslations();

  return (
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
  );
}
