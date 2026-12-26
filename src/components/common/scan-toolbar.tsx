"use client";

import {
  FilesIcon,
  ImagePlusIcon,
  MonitorUpIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  type ComponentProps,
  useEffect,
  useEffectEvent,
  useState,
} from "react";
import { LivePreview, ScanUploadList } from "@/components/common/scan-uploads";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useCanShareScreen } from "@/hooks/use-can-share-screen";
import { useFileInput } from "@/hooks/use-file-input";
import { SCAN_FILE_TYPES } from "@/lib/scan-video/file-types";
import { readsInBackground } from "@/lib/scan-video/screen";
import { isLive, isVideoFile } from "@/lib/scan-video/video-state";

type ScanToolbarProps = ComponentProps<typeof ScanUploadList> & {
  liveText: string;
  onAdd: (files: File[]) => void;
  onShare: () => void;
  onStopSharing: () => void;
};

type UploadsPopoverProps = ComponentProps<typeof ScanUploadList>;

function hasFiles(event: DragEvent) {
  return event.dataTransfer?.types.includes("Files") ?? false;
}

function useFileDrop(onDrop: (files: FileList) => void) {
  const [dragging, setDragging] = useState(false);

  const handleDrop = useEffectEvent(onDrop);

  useEffect(() => {
    function dragOver(event: DragEvent) {
      if (hasFiles(event)) {
        event.preventDefault();
        setDragging(true);
      }
    }

    function dragLeave(event: DragEvent) {
      // Only when it leaves the window
      if (!event.relatedTarget) {
        setDragging(false);
      }
    }

    function drop(event: DragEvent) {
      setDragging(false);

      if (event.dataTransfer && hasFiles(event)) {
        event.preventDefault();
        handleDrop(event.dataTransfer.files);
      }
    }

    window.addEventListener("dragover", dragOver);
    window.addEventListener("dragleave", dragLeave);
    window.addEventListener("drop", drop);

    return () => {
      window.removeEventListener("dragover", dragOver);
      window.removeEventListener("dragleave", dragLeave);
      window.removeEventListener("drop", drop);
    };
  }, []);

  return dragging;
}

function UploadsPopover({ uploads, onView, ...props }: UploadsPopoverProps) {
  const t = useTranslations();

  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline">
          {uploads.some(({ problem }) => problem) ? (
            <TriangleAlertIcon className="text-destructive dark:text-red-400" />
          ) : (
            <FilesIcon />
          )}

          {t("tools.inventoryScanner.input.uploads", {
            count: uploads.length,
          })}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className="w-[min(24rem,calc(100vw-2rem))] p-3"
      >
        <ScanUploadList
          uploads={uploads}
          onView={(id) => {
            setOpen(false);
            onView(id);
          }}
          {...props}
        />
      </PopoverContent>
    </Popover>
  );
}

export function ScanToolbar({
  uploads,
  liveText,
  onAdd,
  onShare,
  onStopSharing,
  onView,
  onRemove,
  onClear,
}: ScanToolbarProps) {
  const t = useTranslations();

  const canShare = useCanShareScreen();

  const { add, open, inputProps } = useFileInput({
    types: SCAN_FILE_TYPES,
    accepts: isVideoFile,
    onAdd,
  });

  const dragging = useFileDrop(add);

  const live = uploads.find(
    (upload) => upload.kind === "video" && isLive(upload),
  );

  return (
    <div className="flex flex-col gap-3">
      <input {...inputProps} />

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={open}>
          <ImagePlusIcon />
          {t("tools.inventoryScanner.input.addMore")}
        </Button>

        {canShare && (
          <Button variant="outline" onClick={live ? onStopSharing : onShare}>
            {live ? (
              <span
                aria-hidden
                className="size-2 animate-pulse rounded-full bg-red-500"
              />
            ) : (
              <MonitorUpIcon />
            )}

            {live
              ? t("tools.inventoryScanner.share.stop")
              : t("tools.inventoryScanner.share.start")}
          </Button>
        )}

        <UploadsPopover
          uploads={uploads}
          onView={onView}
          onRemove={onRemove}
          onClear={onClear}
        />
      </div>

      {live?.kind === "video" && live.source.kind === "screen" && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="w-48 shrink-0 overflow-hidden rounded-md border">
            <LivePreview stream={live.source.stream} />
          </div>

          <div className="flex max-w-prose flex-col gap-1.5 text-sm">
            <p>{liveText}</p>

            {!readsInBackground() && (
              <p className="font-medium">
                {t("tools.inventoryScanner.share.keepVisible")}
              </p>
            )}
          </div>
        </div>
      )}

      {dragging && (
        <div className="border-primary bg-background/85 pointer-events-none fixed inset-2 z-50 flex items-center justify-center rounded-xl border-2 border-dashed text-lg font-semibold">
          {t("tools.inventoryScanner.input.drop")}
        </div>
      )}
    </div>
  );
}
