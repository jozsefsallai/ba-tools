"use client";

import { DownloadIcon, Minimize2Icon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { MemorialLobbyVideoOption } from "@/components/memorial-lobby/memorial-lobby-video-option";
import { MemorialLobbyVideoPopup } from "@/components/memorial-lobby/memorial-lobby-video-popup";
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
import { NumericInput } from "@/components/ui/numeric-input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLobbyVideo } from "@/hooks/use-lobby-video";
import { useStudents } from "@/hooks/use-students";
import { track } from "@/lib/analytics/posthog.client";
import type { StudentVoiceManifest } from "@/lib/game-data/contract";
import { animationKind, SCENARIO } from "@/lib/memorial-lobby/animations";
import {
  AudioUnsupportedError,
  estimateRenderTime,
  estimateVideoSize,
  RecordingUnsupportedError,
  recordMemorialLobby,
} from "@/lib/memorial-lobby/record";
import type { MemorialLobbySize } from "@/lib/memorial-lobby/renderer";
import { lobbyTalkTimings } from "@/lib/memorial-lobby/versions";
import {
  cancelLobbyVideo,
  changeLobbyVideoSettings,
  clearLobbyVideoOutcome,
  endLobbyVideo,
  getLobbyVideo,
  hideLobbyVideo,
  type LobbyVideoOutcome,
  type LobbyVideoRequest,
  reportLobbyVideoProgress,
  startLobbyVideo,
} from "@/lib/memorial-lobby/video";
import {
  hasKoreanVoice,
  LOBBY_TEXT_LANGUAGES,
  LOBBY_VOICES,
  subtitleLanguages,
  talkLineNames,
} from "@/lib/memorial-lobby/voice";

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

const MAX_LOOPS = 20;

const SLOW_RENDER_SECONDS = 60;

type SizeOption = MemorialLobbySize & {
  native: boolean;
};

type MemorialLobbyVideoDialogProps = {
  request: LobbyVideoRequest;
};

function formatLength(seconds: number) {
  const total = Math.round(seconds);

  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function sizeKey({ width, height }: MemorialLobbySize) {
  return `${width}x${height}`;
}

function pickOption<T>(options: T[], preferred: T) {
  return options.includes(preferred) ? preferred : (options[0] ?? preferred);
}

function listSizeOptions(nativeSize: MemorialLobbySize | null): SizeOption[] {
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

function hasVoicedIntro(
  manifest: StudentVoiceManifest,
  animation: string | null,
) {
  return (
    (animation === null || animationKind(animation) === "intro") &&
    talkLineNames(manifest, undefined).length > 0
  );
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function failureOutcome(err: unknown): LobbyVideoOutcome {
  if (err instanceof AudioUnsupportedError) {
    return "audioUnsupported";
  }

  return err instanceof RecordingUnsupportedError ? "unsupported" : "error";
}

function isInBackground() {
  return !getLobbyVideo().open;
}

export function MemorialLobbyVideoDialog({
  request,
}: MemorialLobbyVideoDialogProps) {
  const t = useTranslations();

  const format = useFormatter();

  const { studentMap } = useStudents();

  const { open, settings, progress, outcome } = useLobbyVideo();

  const [confirming, setConfirming] = useState(false);

  const popupButtonRef = useRef<HTMLButtonElement>(null);

  // A change of page closes the dialog under the confirmation.
  if (confirming && !open) {
    setConfirming(false);
  }

  const {
    studentId,
    lobby,
    lobbyIndex,
    lobbyCount,
    version,
    animation,
    playsTalks,
    playbackLengths,
    nativeSize,
    manifest,
    hasAudio,
    defaultVoice,
    defaultTextLanguage,
  } = request;

  const { fps } = settings;

  const animationLabel =
    animation === SCENARIO
      ? t("tools.students.detail.memorialLobby.scenario")
      : (animation ?? t("tools.students.detail.memorialLobby.sequence"));

  const student = studentId ? studentMap[studentId] : null;

  const subject = [
    student?.name,
    lobbyCount > 1 &&
      t("tools.students.detail.memorialLobby.lobby", {
        index: lobbyIndex + 1,
      }),
    version && t(`tools.students.detail.memorialLobby.versions.${version}`),
    animationLabel,
  ]
    .filter(Boolean)
    .join(" · ");

  const sizes = listSizeOptions(nativeSize);

  const size =
    sizes.find((s) => sizeKey(s) === settings.size) ??
    sizes.find((s) => s.width === DEFAULT_WIDTH) ??
    sizes[sizes.length - 1];

  const recording = progress !== null;

  const voices = LOBBY_VOICES.filter(
    (v) => v === "jp" || (manifest && hasKoreanVoice(manifest)),
  );

  const voice = pickOption(voices, settings.voice ?? defaultVoice);

  // Students who aren't on Global yet only have Japanese text.
  const textLanguages = LOBBY_TEXT_LANGUAGES.filter(
    (language) =>
      manifest && subtitleLanguages(manifest, language).has(language),
  );

  const textLanguage = pickOption(
    textLanguages,
    settings.textLanguage ?? defaultTextLanguage,
  );

  const audio = hasAudio && settings.audio;
  const bubbles = !!manifest && playsTalks && settings.bubbles;

  const speaks =
    !!manifest && (playsTalks || hasVoicedIntro(manifest, animation));

  const playbackLength = playbackLengths[voice];

  const loops =
    playbackLength.loop > 0
      ? Math.min(
          MAX_LOOPS,
          Math.max(1, Math.floor(Number(settings.loops) || 1)),
        )
      : 1;

  const length = playbackLength.intro + playbackLength.loop * loops;

  const megabytes =
    estimateVideoSize(size.width, size.height, fps, length, audio) / 1e6;

  const slow =
    estimateRenderTime(size.width, size.height, fps, length) >
    SLOW_RENDER_SECONDS;

  // Not in `record`, which would use the language the render was started in.
  useEffect(() => {
    if (!outcome) {
      return;
    }

    const message = t(`tools.students.detail.memorialLobby.video.${outcome}`);

    if (outcome === "done") {
      toast.success(message);
    } else {
      toast.error(message);
    }

    clearLobbyVideoOutcome();
  }, [
    outcome,
  ]);

  function focusPopup(event: Event) {
    if (popupButtonRef.current) {
      event.preventDefault();
      popupButtonRef.current.focus();
    }
  }

  async function record() {
    const signal = startLobbyVideo();

    if (!signal) {
      return;
    }

    const startedAt = performance.now();

    try {
      const { blob, extension } = await recordMemorialLobby({
        lobby,
        animation,
        talks: manifest ? lobbyTalkTimings(manifest, version, voice) : [],
        speech:
          manifest && studentId
            ? {
                manifest,
                studentId,
                isGlobalLobby: version === "global",
                voice,
                textLanguage: bubbles ? textLanguage : null,
              }
            : null,
        audio,
        width: size.width,
        height: size.height,
        fps,
        loops,
        signal,
        isInBackground,
        onProgress: (value) => reportLobbyVideoProgress(signal, value),
      });

      signal.throwIfAborted();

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

      if (studentId) {
        track("memorial_lobby_video_downloaded", {
          student_id: studentId,
          lobby_index: lobbyIndex,
          sequence: animation === null,
          width: size.width,
          fps,
          loops,
          audio,
          bubbles,
          voice: audio && speaks ? voice : null,
          bubble_language: bubbles ? textLanguage : null,
          duration_ms: Math.round(performance.now() - startedAt),
        });
      }

      endLobbyVideo(signal, "done");
    } catch (err) {
      if (signal.aborted) {
        return;
      }

      console.error("Failed to record memorial lobby", err);

      endLobbyVideo(signal, failureOutcome(err));
    }
  }

  return (
    <>
      {recording && (
        <MemorialLobbyVideoPopup
          subject={subject}
          progress={progress}
          hidden={open}
          showButtonRef={popupButtonRef}
        />
      )}

      <Dialog open={open} onOpenChange={hideLobbyVideo}>
        <DialogContent
          onCloseAutoFocus={focusPopup}
          className="max-h-[90dvh] overflow-y-auto sm:max-w-md"
        >
          <DialogHeader>
            <DialogTitle>
              {t("tools.students.detail.memorialLobby.video.title")}
            </DialogTitle>

            <DialogDescription>{subject}</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="lobby-video-size">
                {t("tools.students.detail.memorialLobby.video.resolution")}
              </Label>

              <Select
                value={sizeKey(size)}
                onValueChange={(value) =>
                  changeLobbyVideoSettings({
                    size: value,
                  })
                }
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
                  onValueChange={(value) =>
                    changeLobbyVideoSettings({
                      fps: Number(value),
                    })
                  }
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

              {playbackLength.loop > 0 && (
                <div className="grid gap-2">
                  <Label htmlFor="lobby-video-loops">
                    {t("tools.students.detail.memorialLobby.video.loops")}
                  </Label>

                  <NumericInput
                    id="lobby-video-loops"
                    min={1}
                    max={MAX_LOOPS}
                    step={1}
                    value={settings.loops}
                    onValueChange={(value) =>
                      changeLobbyVideoSettings({
                        loops: value,
                      })
                    }
                    onBlur={() =>
                      changeLobbyVideoSettings({
                        loops,
                      })
                    }
                    disabled={recording}
                  />
                </div>
              )}
            </div>

            {(hasAudio || manifest) && (
              <div className="grid gap-3">
                {hasAudio && (
                  <MemorialLobbyVideoOption
                    label={t("tools.students.detail.memorialLobby.video.audio")}
                    checked={settings.audio}
                    onCheckedChange={(checked) =>
                      changeLobbyVideoSettings({
                        audio: checked,
                      })
                    }
                    disabled={recording}
                    showLanguages={speaks}
                    languageLabel={t(
                      "tools.students.detail.memorialLobby.video.audioLanguage",
                    )}
                    language={voice}
                    languages={voices.map((value) => ({
                      value,
                      label: t(
                        `tools.students.detail.memorialLobby.voices.${value}`,
                      ),
                    }))}
                    onLanguageChange={(value) =>
                      changeLobbyVideoSettings({
                        voice: value,
                      })
                    }
                  />
                )}

                {manifest && (
                  <MemorialLobbyVideoOption
                    label={t(
                      "tools.students.detail.memorialLobby.video.bubbles",
                    )}
                    checked={bubbles}
                    onCheckedChange={(checked) =>
                      changeLobbyVideoSettings({
                        bubbles: checked,
                      })
                    }
                    disabled={recording || !playsTalks}
                    showLanguages={playsTalks}
                    languageLabel={t(
                      "tools.students.detail.memorialLobby.video.bubbleLanguage",
                    )}
                    language={textLanguage}
                    languages={textLanguages.map((value) => ({
                      value,
                      label: t(
                        `tools.students.detail.memorialLobby.video.bubbleLanguages.${value}`,
                      ),
                    }))}
                    onLanguageChange={(value) =>
                      changeLobbyVideoSettings({
                        textLanguage: value,
                      })
                    }
                  />
                )}

                {manifest && !playsTalks && (
                  <p className="text-muted-foreground text-xs">
                    {t("tools.students.detail.memorialLobby.video.talksHint")}
                  </p>
                )}
              </div>
            )}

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
                <Progress
                  value={progress * 100}
                  aria-label={t(
                    "tools.students.detail.memorialLobby.video.popupTitle",
                  )}
                />

                <p className="text-muted-foreground text-xs">
                  {t("tools.students.detail.memorialLobby.video.progress", {
                    percent: Math.floor(progress * 100),
                  })}
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={cancelLobbyVideo}>
              {t("tools.students.detail.memorialLobby.video.cancel")}
            </Button>

            {recording ? (
              <Button onClick={hideLobbyVideo}>
                <Minimize2Icon />
                {t("tools.students.detail.memorialLobby.video.background")}
              </Button>
            ) : (
              <Button onClick={() => (slow ? setConfirming(true) : record())}>
                <DownloadIcon />
                {t("tools.students.detail.memorialLobby.video.download")}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>

        <AlertDialog open={confirming} onOpenChange={setConfirming}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t("tools.students.detail.memorialLobby.video.slow.title")}
              </AlertDialogTitle>

              <AlertDialogDescription>
                {t(
                  "tools.students.detail.memorialLobby.video.slow.description",
                )}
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
    </>
  );
}
