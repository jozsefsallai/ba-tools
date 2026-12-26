"use client";

import { MonitorUpIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { ScanUploadList } from "@/components/common/scan-uploads";
import { ScreenshotDropZone } from "@/components/common/screenshot-drop-zone";
import { Button } from "@/components/ui/button";
import { useCanShareScreen } from "@/hooks/use-can-share-screen";
import { SCAN_FILE_TYPES } from "@/lib/scan-video/file-types";
import { readsInBackground } from "@/lib/scan-video/screen";
import { isLive, isVideoFile } from "@/lib/scan-video/video-state";

type ScreenShareProps = {
  sharing: boolean;
  shareText: string;
  liveText: string;
  onShare: () => void;
  onStopSharing: () => void;
};

type ScanInputProps = Omit<ScreenShareProps, "sharing"> &
  ComponentProps<typeof ScanUploadList> & {
    onAdd: (files: File[]) => void;
  };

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
        types={SCAN_FILE_TYPES}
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
        <ScanUploadList
          uploads={uploads}
          onView={onView}
          onRemove={onRemove}
          onClear={onClear}
        />
      )}
    </div>
  );
}
