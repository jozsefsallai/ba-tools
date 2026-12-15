"use client";

import { DownloadIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { LobbyVersion } from "@/app/[locale]/students/[id]/_lib/lobby-versions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  NumericInput,
  type NumericInputValue,
} from "@/components/ui/numeric-input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { track } from "@/lib/analytics/posthog.client";
import {
  estimateRenderTime,
  estimateVideoSize,
} from "@/lib/memorial-lobby/record";
import type { MemorialLobbyRenderer } from "@/lib/memorial-lobby/renderer";
import type { ResolvedMemorialLobbyVersion } from "@/lib/student-spine";

const WIDTHS = [
  2048,
  1600,
  1440,
  1024,
  800,
];

const DEFAULT_WIDTH = 1440;

const FRAME_RATES = [
  24,
  30,
  60,
];

const DEFAULT_FRAME_RATE = 60;

const MAX_LOOPS = 20;

const SLOW_RENDER_SECONDS = 60;

type Size = NonNullable<MemorialLobbyRenderer["nativeSize"]>;

type SizeOption = Size & {
  native: boolean;
};

type MemorialLobbyVideoDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lobby: ResolvedMemorialLobbyVersion;
  lobbyIndex: number;
  lobbyCount: number;
  /** `null` for lobbies that only have one. */
  version: LobbyVersion | null;
  animation: string | null;
  playbackLength: MemorialLobbyRenderer["playbackLength"];
  nativeSize: MemorialLobbyRenderer["nativeSize"];
  studentId?: string;
};

function formatLength(seconds: number) {
  const total = Math.round(seconds);

  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function sizeKey({ width, height }: Size) {
  return `${width}x${height}`;
}

function listSizeOptions(nativeSize: Size | null): SizeOption[] {
  const scaled = WIDTHS.filter(
    (width) => !nativeSize || width < nativeSize.width,
  ).map((width) => ({
    width,
    height: (width / 4) * 3,
    native: false,
  }));

  if (!nativeSize) {
    return scaled;
  }

  return [
    {
      ...nativeSize,
      native: true,
    },
    ...scaled,
  ];
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function MemorialLobbyVideoDialog({
  open,
  onOpenChange,
  lobby,
  lobbyIndex,
  lobbyCount,
  version,
  animation,
  playbackLength,
  nativeSize,
  studentId,
}: MemorialLobbyVideoDialogProps) {
  const t = useTranslations();

  const format = useFormatter();

  const sizes = listSizeOptions(nativeSize);

  const [sizeValue, setSizeValue] = useState(() =>
    sizeKey(
      sizes.find((s) => s.width === DEFAULT_WIDTH) ?? sizes.at(-1) ?? sizes[0],
    ),
  );

  const [fps, setFps] = useState(DEFAULT_FRAME_RATE);
  const [loopsInput, setLoopsInput] = useState<NumericInputValue>(1);
  const [confirming, setConfirming] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const animationLabel =
    animation ?? t("tools.students.detail.memorialLobby.sequence");

  const subject = version
    ? `${t(`tools.students.detail.memorialLobby.versions.${version}`)} · ${animationLabel}`
    : animationLabel;

  const size = sizes.find((s) => sizeKey(s) === sizeValue) ?? sizes[0];

  const loops = Math.min(
    MAX_LOOPS,
    Math.max(1, Math.floor(Number(loopsInput) || 1)),
  );

  const recording = progress !== null;

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
    }
  }, [
    open,
  ]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  const length = playbackLength.intro + playbackLength.loop * loops;

  const megabytes = size
    ? estimateVideoSize(size.width, size.height, fps, length) / 1e6
    : 0;

  const slow =
    !!size &&
    estimateRenderTime(size.width, size.height, fps, length) >
      SLOW_RENDER_SECONDS;

  async function record() {
    if (!size) {
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setProgress(0);

    const startedAt = performance.now();

    try {
      const { recordMemorialLobby } = await import(
        "@/lib/memorial-lobby/record"
      );

      const { blob, extension } = await recordMemorialLobby({
        lobby,
        animation,
        width: size.width,
        height: size.height,
        fps,
        loops,
        signal: controller.signal,
        onProgress: setProgress,
      });

      // Canceled while the file was being finished.
      controller.signal.throwIfAborted();

      const name = [
        studentId ?? "memorial-lobby",
        `lobby-${lobbyIndex + 1}`,
        ...(version
          ? [
              version,
            ]
          : []),
        animation ?? "sequence",
      ].join("-");

      downloadBlob(blob, `${name}${extension}`);

      toast.success(t("tools.students.detail.memorialLobby.video.done"));

      if (studentId) {
        track("memorial_lobby_video_downloaded", {
          student_id: studentId,
          lobby_index: lobbyIndex,
          sequence: animation === null,
          width: size.width,
          fps,
          loops,
          duration_ms: Math.round(performance.now() - startedAt),
        });
      }

      onOpenChange(false);
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }

      console.error("Failed to record memorial lobby", err);

      const { RecordingUnsupportedError } = await import(
        "@/lib/memorial-lobby/record"
      );

      toast.error(
        err instanceof RecordingUnsupportedError
          ? t("tools.students.detail.memorialLobby.video.unsupported")
          : t("tools.students.detail.memorialLobby.video.error"),
      );
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setProgress(null);
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {t("tools.students.detail.memorialLobby.video.title")}
          </DialogTitle>

          <DialogDescription>
            {lobbyCount > 1
              ? t(
                  "tools.students.detail.memorialLobby.video.subjectWithLobby",
                  {
                    lobby: lobbyIndex + 1,
                    animation: subject,
                  },
                )
              : subject}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="lobby-video-size">
              {t("tools.students.detail.memorialLobby.video.resolution")}
            </Label>

            <Select
              value={sizeValue}
              onValueChange={setSizeValue}
              disabled={recording}
            >
              <SelectTrigger id="lobby-video-size" className="w-full">
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                {sizes.map((s) => (
                  <SelectItem key={sizeKey(s)} value={sizeKey(s)}>
                    {t(
                      s.native
                        ? "tools.students.detail.memorialLobby.video.nativeSize"
                        : "tools.students.detail.memorialLobby.video.size",
                      {
                        width: s.width,
                        height: s.height,
                      },
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="lobby-video-fps">
                {t("tools.students.detail.memorialLobby.video.frameRate")}
              </Label>

              <Select
                value={String(fps)}
                onValueChange={(value) => setFps(Number(value))}
                disabled={recording}
              >
                <SelectTrigger id="lobby-video-fps" className="w-full">
                  <SelectValue />
                </SelectTrigger>

                <SelectContent>
                  {FRAME_RATES.map((rate) => (
                    <SelectItem key={rate} value={String(rate)}>
                      {t("tools.students.detail.memorialLobby.video.fps", {
                        fps: rate,
                      })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="lobby-video-loops">
                {t("tools.students.detail.memorialLobby.video.loops")}
              </Label>

              <NumericInput
                id="lobby-video-loops"
                min={1}
                max={MAX_LOOPS}
                step={1}
                value={loopsInput}
                onValueChange={setLoopsInput}
                onBlur={() => setLoopsInput(loops)}
                disabled={recording}
              />
            </div>
          </div>

          <p className="text-muted-foreground text-sm">
            {t("tools.students.detail.memorialLobby.video.summary", {
              length: formatLength(length),
              size: format.number(megabytes, {
                maximumFractionDigits: megabytes < 10 ? 1 : 0,
              }),
            })}
          </p>

          {recording && (
            <div className="grid gap-2">
              <Progress value={progress * 100} />

              <p className="text-muted-foreground text-xs">
                {t("tools.students.detail.memorialLobby.video.progress", {
                  percent: Math.floor(progress * 100),
                })}
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("tools.students.detail.memorialLobby.video.cancel")}
          </Button>

          <Button
            onClick={() => (slow ? setConfirming(true) : record())}
            disabled={recording || !size}
          >
            <DownloadIcon />

            {recording
              ? t("tools.students.detail.memorialLobby.video.recording")
              : t("tools.students.detail.memorialLobby.video.download")}
          </Button>
        </DialogFooter>
      </DialogContent>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("tools.students.detail.memorialLobby.video.slow.title")}
            </AlertDialogTitle>

            <AlertDialogDescription>
              {t("tools.students.detail.memorialLobby.video.slow.description")}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel>
              {t("tools.students.detail.memorialLobby.video.cancel")}
            </AlertDialogCancel>

            <AlertDialogAction onClick={record}>
              {t("tools.students.detail.memorialLobby.video.slow.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
