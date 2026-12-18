"use client";

import {
  CameraIcon,
  CheckIcon,
  FilmIcon,
  LoaderCircleIcon,
  MaximizeIcon,
  MessageCircleIcon,
  MessageCircleOffIcon,
  MinimizeIcon,
  PlayIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { VolumeControl } from "@/components/common/volume-control";
import { MemorialLobbyBubble } from "@/components/memorial-lobby/memorial-lobby-bubble";
import { MemorialLobbyTips } from "@/components/memorial-lobby/memorial-lobby-tips";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLobbyTalks } from "@/hooks/use-lobby-talks";
import { useLobbyVideoRendering } from "@/hooks/use-lobby-video";
import { useLobbyVolume } from "@/hooks/use-lobby-volume";
import { useVoiceSettings } from "@/hooks/use-voice-settings";
import { track } from "@/lib/analytics/posthog.client";
import type {
  MemorialLobbyPoint,
  StudentVoiceManifest,
} from "@/lib/game-data/contract";
import { SCENARIO } from "@/lib/memorial-lobby/animations";
import { LobbyAudio } from "@/lib/memorial-lobby/audio";
import { BgmPlayer, fetchMemorialLobbyBgm } from "@/lib/memorial-lobby/bgm";
import type {
  MemorialLobbyAnimation,
  MemorialLobbyRenderer,
  TouchMode,
} from "@/lib/memorial-lobby/renderer";
import {
  type LobbyVersion,
  listLobbyVersions,
  lobbyTalkTimings,
} from "@/lib/memorial-lobby/versions";
import { openLobbyVideo } from "@/lib/memorial-lobby/video";
import {
  findSubtitle,
  hasKoreanVoice,
  LOBBY_VOICES,
  type LobbyTextLanguage,
  type LobbyVoice,
  VoicePlayer,
} from "@/lib/memorial-lobby/voice";
import { sleep } from "@/lib/sleep";
import type { ResolvedMemorialLobby } from "@/lib/student-spine";
import { cn } from "@/lib/utils";

const SHOW_DEBUG_TOOLS = process.env.NODE_ENV !== "production";

const SCREENSHOT_KEY = "s";

/** The animation select's value for the lobby's own sequence. */
const SEQUENCE = "sequence";

// Presses within these (ms and px) are clicks; others are touches.
const CLICK_DURATION = 300;
const CLICK_DISTANCE = 10;

// How long (ms) the lobby waits for its voice lines, which intros may have.
const TALKS_TIMEOUT = 4000;

const OVERLAY_BUTTON_CLASS =
  "bg-background/80 dark:bg-background/80 rounded-full backdrop-blur";

export const ZONE_LEGEND = [
  {
    label: "Headpat",
    color: "#ff0080",
  },
  {
    label: "Cheek",
    color: "#ff9900",
  },
  {
    label: "Hand",
    color: "#00d0ff",
  },
];

type Status = "idle" | "loading" | "ready" | "error";

type Cursor = "default" | "grab" | "grabbing";

type Press = MemorialLobbyPoint & {
  pointerId: number;
  time: number;
  mode: TouchMode | null;
  dragged: boolean;
  position: MemorialLobbyPoint;
  holdTimer: number | undefined;
};

export type MemorialLobbyViewerProps = {
  lobbies: ResolvedMemorialLobby[];
  posterUrl: string;
  studentId?: string;
  autoPlay?: boolean;
  compact?: boolean;
  showZones?: boolean;
  hideTips?: boolean;
};

function pointerPosition(event: PointerEvent<HTMLDivElement>) {
  const rect = event.currentTarget.getBoundingClientRect();

  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
}

function isDrag(press: Press, event: PointerEvent<HTMLDivElement>) {
  return (
    Math.hypot(event.clientX - press.x, event.clientY - press.y) >
    CLICK_DISTANCE
  );
}

function isTalkClick(press: Press, event: PointerEvent<HTMLDivElement>) {
  return (
    press.mode === null &&
    event.timeStamp - press.time <= CLICK_DURATION &&
    !press.dragged &&
    !isDrag(press, event)
  );
}

// Lobbies with a Global version speak the language of each server.
function lobbyTextLanguage(
  version: LobbyVersion | null,
  locale: string,
): LobbyTextLanguage {
  if (version === "jp") {
    return "jp";
  }

  if (version === "global") {
    return "en";
  }

  return locale === "ja" ? "jp" : "en";
}

function playbackLengthIn(
  voice: LobbyVoice,
  renderer: MemorialLobbyRenderer,
  version: LobbyVersion | null,
  manifest: StudentVoiceManifest | null,
) {
  return renderer.playbackLengthWith(
    manifest ? lobbyTalkTimings(manifest, version, voice) : [],
  );
}

export function MemorialLobbyViewer({
  lobbies,
  posterUrl,
  studentId,
  autoPlay = false,
  compact = false,
  showZones: showZonesProp,
  hideTips = false,
}: MemorialLobbyViewerProps) {
  const t = useTranslations();

  const locale = useLocale();

  const { volume, changeVolume, commitVolume, toggleMuted } = useLobbyVolume();

  const { voice, clickToTalk, changeSettings } = useVoiceSettings();

  const rendering = useLobbyVideoRendering();

  const [status, setStatus] = useState<Status>(autoPlay ? "loading" : "idle");
  const [lobbyIndex, setLobbyIndex] = useState(0);

  const [selectedVersion, setSelectedVersion] = useState<LobbyVersion | null>(
    null,
  );

  const [animations, setAnimations] = useState<MemorialLobbyAnimation[]>([]);
  const [animation, setAnimation] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [localShowZones, setShowZones] = useState(false);
  const [cursor, setCursor] = useState<Cursor>("default");
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [hasBgm, setHasBgm] = useState(false);
  const [hasTalks, setHasTalks] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<MemorialLobbyRenderer | null>(null);
  const touchModeRef = useRef<TouchMode | null>(null);
  const scrollBeforeFullscreenRef = useRef<number | null>(null);
  const pressRef = useRef<Press | null>(null);
  const audioRef = useRef<LobbyAudio | null>(null);
  const bgmPlayerRef = useRef<BgmPlayer | null>(null);
  const voicePlayerRef = useRef<VoicePlayer | null>(null);

  // Screenshot key is used while interacting with the student in the memorial
  // lobby because you can't click the screenshot button.
  const copyScreenshotRef = useRef(copyScreenshot);
  copyScreenshotRef.current = copyScreenshot;

  const showZones = showZonesProp ?? localShowZones;
  const selectedLobby = lobbies[lobbyIndex] ?? lobbies[0];
  const versions = listLobbyVersions(selectedLobby);

  const version =
    versions.find((v) => v === selectedVersion) ?? versions[0] ?? null;

  const lobby =
    selectedLobby.variants.find((v) => v.kind === version) ?? selectedLobby;

  const { manifest, subtitle, timings, events, loadTalks } = useLobbyTalks({
    studentId: compact ? undefined : studentId,
    version,
    voice,
    playerRef: voicePlayerRef,
  });

  const textLanguage = lobbyTextLanguage(version, locale);

  const spoken =
    manifest && subtitle && findSubtitle(manifest, subtitle, textLanguage);

  const clickToTalkLabel = clickToTalk
    ? t("tools.students.detail.memorialLobby.clickToTalkOff")
    : t("tools.students.detail.memorialLobby.clickToTalkOn");

  const fullscreenLabel = isFullscreen
    ? t("tools.students.detail.memorialLobby.exitFullscreen")
    : t("tools.students.detail.memorialLobby.fullscreen");

  const muteLabel =
    volume === 0
      ? t("tools.students.detail.memorialLobby.unmute")
      : t("tools.students.detail.memorialLobby.mute");

  const videoLabel = rendering
    ? t("tools.students.detail.memorialLobby.video.show")
    : t("tools.students.detail.memorialLobby.video.title");

  useEffect(() => {
    function handleVisibilityChange() {
      audioRef.current?.setSuspended(document.hidden);
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      bgmPlayerRef.current?.stop();
      bgmPlayerRef.current = null;
      voicePlayerRef.current?.stop();
      voicePlayerRef.current = null;
      audioRef.current?.destroy();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!autoPlay || compact) {
      return;
    }

    startAudio();

    function resumeAudio() {
      audioRef.current?.resume();
    }

    window.addEventListener("pointerdown", resumeAudio, true);
    window.addEventListener("pointerup", resumeAudio, true);

    return () => {
      window.removeEventListener("pointerdown", resumeAudio, true);
      window.removeEventListener("pointerup", resumeAudio, true);
    };
  }, []);

  useEffect(() => {
    setCanFullscreen(document.fullscreenEnabled);

    function handleFullscreenChange() {
      const fullscreen =
        !!containerRef.current &&
        document.fullscreenElement === containerRef.current;

      setIsFullscreen(fullscreen);

      const scrollY = scrollBeforeFullscreenRef.current;

      if (!fullscreen && scrollY !== null) {
        scrollBeforeFullscreenRef.current = null;

        requestAnimationFrame(() => {
          window.scrollTo({
            top: scrollY,
            behavior: "instant",
          });
        });
      }
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  useEffect(() => {
    if (status === "idle") {
      return;
    }

    const container = containerRef.current;
    const canvas = canvasRef.current;

    if (!container || !canvas) {
      return;
    }

    let cancelled = false;
    let renderer: MemorialLobbyRenderer | null = null;

    setStatus("loading");
    setAnimations([]);
    setHasTalks(false);

    // A new renderer starts with the lobby's sequence.
    setAnimation(null);

    (async () => {
      try {
        const [{ MemorialLobbyRenderer }] = await Promise.all([
          import("@/lib/memorial-lobby/renderer"),
          Promise.race([
            loadTalks(),
            sleep(TALKS_TIMEOUT),
          ]),
        ]);

        if (cancelled) {
          return;
        }

        renderer = new MemorialLobbyRenderer(
          canvas,
          container.clientWidth,
          container.clientHeight,
          {
            events,
          },
        );

        rendererRef.current = renderer;

        await renderer.load(lobby);

        if (cancelled) {
          return;
        }

        setAnimations(renderer.animations);
        setStatus("ready");
      } catch (err) {
        console.error("Failed to load memorial lobby", err);

        if (!cancelled) {
          setStatus("error");
        }
      }
    })();

    const observer = new ResizeObserver(() => {
      renderer?.resize(container.clientWidth, container.clientHeight);
    });

    observer.observe(container);

    return () => {
      cancelled = true;
      forgetPress();
      observer.disconnect();
      renderer?.destroy();
      events.silence?.();
      events.subtitle?.(null);

      if (rendererRef.current === renderer) {
        rendererRef.current = null;
      }
    };
  }, [
    status === "idle",
    lobby,
  ]);

  useEffect(() => {
    const renderer = rendererRef.current;

    if (status === "ready" && renderer) {
      renderer.setTalks(timings);
      setHasTalks(renderer.hasTalks);
    }
  }, [
    timings,
    status,
  ]);

  useEffect(() => {
    if (status === "ready") {
      rendererRef.current?.setShowZones(showZones);
    }
  }, [
    showZones,
    status,
  ]);

  useEffect(() => {
    const player = bgmPlayerRef.current;

    setHasBgm(false);

    if (status !== "ready" || !player) {
      return;
    }

    const controller = new AbortController();

    (async () => {
      try {
        const bgm = await fetchMemorialLobbyBgm(lobby.id);

        if (!bgm || controller.signal.aborted) {
          return;
        }

        await player.play(bgm, controller.signal);

        if (!controller.signal.aborted) {
          setHasBgm(true);
        }
      } catch (err) {
        if (controller.signal.aborted) {
          return;
        }

        // Not every browser decodes Ogg Vorbis; the lobby plays on without music.
        console.error("Failed to play the memorial lobby's BGM", err);
      }
    })();

    return () => {
      controller.abort();
      player.stop();
    };
  }, [
    status === "ready",
    lobby.id,
  ]);

  useEffect(() => {
    audioRef.current?.setVolume(volume);
  }, [
    volume,
  ]);

  useEffect(() => {
    if (status !== "ready") {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (
        !touchModeRef.current ||
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.key.toLowerCase() !== SCREENSHOT_KEY
      ) {
        return;
      }

      event.preventDefault();
      copyScreenshotRef.current();
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    status,
  ]);

  function startAudio() {
    if (compact || audioRef.current) {
      return;
    }

    try {
      const audio = new LobbyAudio(volume);

      audioRef.current = audio;
      bgmPlayerRef.current = new BgmPlayer(audio);
      voicePlayerRef.current = new VoicePlayer(audio);
    } catch (err) {
      console.error("Failed to start audio", err);
    }
  }

  function start() {
    setStatus("loading");

    // Made in the click, so browsers let it play.
    startAudio();

    if (studentId) {
      track("memorial_lobby_started", {
        student_id: studentId,
        lobby_index: lobbyIndex,
      });
    }
  }

  function selectAnimation(value: string) {
    const id = value === SEQUENCE ? null : value;

    setAnimation(id);
    forgetPress();
    rendererRef.current?.playAnimation(id);
  }

  function openVideoDialog() {
    const renderer = rendererRef.current;

    if (!renderer) {
      return;
    }

    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }

    openLobbyVideo({
      studentId,
      lobby,
      lobbyIndex,
      lobbyCount: lobbies.length,
      version,
      animation,
      playsTalks: renderer.playsTalks,
      playbackLengths: {
        jp: playbackLengthIn("jp", renderer, version, manifest),
        kr: playbackLengthIn("kr", renderer, version, manifest),
      },
      nativeSize: renderer.nativeSize,
      manifest: hasTalks ? manifest : null,
      hasAudio: hasBgm || hasTalks,
      defaultVoice: voice,
      defaultTextLanguage: textLanguage,
    });
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      scrollBeforeFullscreenRef.current = window.scrollY;

      containerRef.current?.requestFullscreen().catch((err) => {
        scrollBeforeFullscreenRef.current = null;
        console.error("Failed to enter fullscreen", err);
      });
    }
  }

  async function copyScreenshot() {
    const renderer = rendererRef.current;

    if (!renderer) {
      return;
    }

    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "image/png": renderer.screenshot({
            native: !isFullscreen,
          }),
        }),
      ]);
    } catch (err) {
      console.error("Failed to copy lobby screenshot", err);
      toast.error(t("tools.students.detail.memorialLobby.screenshotFailed"));
      return;
    }

    toast.success(t("tools.students.detail.memorialLobby.screenshotCopied"));

    if (studentId) {
      track("memorial_lobby_screenshot_copied", {
        student_id: studentId,
        lobby_index: lobbyIndex,
        fullscreen: isFullscreen,
      });
    }

    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    const renderer = rendererRef.current;

    if (
      status !== "ready" ||
      !renderer ||
      event.button !== 0 ||
      pressRef.current
    ) {
      return;
    }

    const position = pointerPosition(event);
    const zone = renderer.zoneAt(position.x, position.y);

    // Cheeks and hands react to clicks on their own.
    const mayBeClick =
      clickToTalk && hasTalks && zone !== "cheek" && zone !== "hand";

    event.currentTarget.setPointerCapture(event.pointerId);

    pressRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      time: event.timeStamp,
      mode: null,
      dragged: false,
      position,
      holdTimer: mayBeClick
        ? window.setTimeout(startTouch, CLICK_DURATION)
        : undefined,
    };

    if (!mayBeClick) {
      startTouch();
    }
  }

  function startTouch() {
    const press = pressRef.current;

    if (!press) {
      return;
    }

    const mode =
      rendererRef.current?.startTouch(press.position.x, press.position.y) ??
      null;

    window.clearTimeout(press.holdTimer);
    press.holdTimer = undefined;
    press.mode = mode;
    touchModeRef.current = mode;

    if (mode) {
      setCursor(mode === "look" ? "default" : "grabbing");
    }
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const renderer = rendererRef.current;

    if (status !== "ready" || !renderer) {
      return;
    }

    const press = pressRef.current;

    if (press && press.pointerId !== event.pointerId) {
      return;
    }

    const { x, y } = pointerPosition(event);

    if (press) {
      press.position = {
        x,
        y,
      };

      press.dragged ||= isDrag(press, event);

      if (press.dragged && press.holdTimer !== undefined) {
        startTouch();
      }
    }

    if (touchModeRef.current) {
      renderer.moveTouch(x, y);
    } else if (event.pointerType === "mouse") {
      setCursor(
        renderer.canTouch && renderer.zoneAt(x, y) ? "grab" : "default",
      );
    }
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    const press = pressRef.current;

    if (press?.pointerId !== event.pointerId) {
      return;
    }

    endPress(event);

    if (clickToTalk && isTalkClick(press, event)) {
      rendererRef.current?.playNextTalk();
    }
  }

  function endPress(event: PointerEvent<HTMLDivElement>) {
    const press = pressRef.current;

    if (press?.pointerId !== event.pointerId) {
      return;
    }

    forgetPress();

    if (!press.mode) {
      return;
    }

    const renderer = rendererRef.current;

    renderer?.endTouch();

    const { x, y } = pointerPosition(event);

    setCursor(
      event.pointerType === "mouse" && renderer?.zoneAt(x, y)
        ? "grab"
        : "default",
    );
  }

  function forgetPress() {
    window.clearTimeout(pressRef.current?.holdTimer);
    pressRef.current = null;
    touchModeRef.current = null;
    setCursor("default");
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={endPress}
        onLostPointerCapture={endPress}
        style={{
          cursor: cursor === "default" ? undefined : cursor,
        }}
        className={cn(
          "bg-muted group relative aspect-[4/3] w-full overflow-hidden rounded-lg border",
          "[&:fullscreen]:rounded-none [&:fullscreen]:border-0 [&:fullscreen]:bg-black",
          // Pressing and dragging steers the student's gaze, so it shouldn't
          // scroll the page on touch screens.
          status === "ready" && "touch-none select-none",
        )}
      >
        {status === "idle" ? (
          <button
            type="button"
            onClick={start}
            className="group absolute inset-0 flex items-center justify-center"
          >
            <img
              src={posterUrl}
              alt=""
              aria-hidden
              className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-md"
            />

            <span className="bg-background/90 relative flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold shadow-md transition group-hover:scale-105">
              <PlayIcon className="size-4" />
              {t("tools.students.detail.memorialLobby.load")}
            </span>
          </button>
        ) : (
          <canvas
            // A destroyed WebGL context can't be reused, so each version of
            // a lobby gets a fresh canvas.
            key={`${lobby.id}-${lobby.prefab}`}
            ref={canvasRef}
            className={cn(
              "absolute inset-0 h-full w-full transition-opacity",
              status === "ready" ? "opacity-100" : "opacity-0",
            )}
          />
        )}

        {status === "loading" && (
          <div className="text-muted-foreground absolute inset-0 flex items-center justify-center gap-2 text-sm">
            <LoaderCircleIcon className="size-4 animate-spin" />
            {t("tools.students.detail.memorialLobby.loading")}
          </div>
        )}

        {status === "error" && (
          <div className="text-muted-foreground absolute inset-0 flex items-center justify-center gap-2 text-sm">
            <TriangleAlertIcon className="size-4" />
            {t("tools.students.detail.memorialLobby.error")}
          </div>
        )}

        {hasTalks && (
          <MemorialLobbyBubble
            subtitle={spoken}
            bubbleKey={`${subtitle?.play}-${!!spoken?.think}`}
            textKey={String(subtitle?.index)}
            places={lobby.scene?.bubbles}
            containerRef={containerRef}
          />
        )}

        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start gap-1.5">
          {(lobbies.length > 1 ||
            versions.length > 0 ||
            (status === "ready" && animations.length > 0)) && (
            <div
              // Presses on the controls shouldn't touch the student.
              onPointerDown={(event) => event.stopPropagation()}
              className={cn(
                "pointer-events-auto flex min-w-0 flex-wrap items-center gap-1.5 transition-opacity",
                // Out of the way while the lobby plays; nothing to hide before.
                status === "ready" &&
                  !menuOpen &&
                  "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100",
              )}
            >
              {lobbies.length > 1 && (
                <Select
                  value={String(lobbyIndex)}
                  onValueChange={(value) => setLobbyIndex(Number(value))}
                  onOpenChange={setMenuOpen}
                >
                  <SelectTrigger
                    className={cn(OVERLAY_BUTTON_CLASS, "h-8 w-auto")}
                    aria-label={t(
                      "tools.students.detail.memorialLobby.lobbyLabel",
                    )}
                  >
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent
                    container={isFullscreen ? containerRef.current : undefined}
                  >
                    {lobbies.map((l, idx) => (
                      <SelectItem key={l.id} value={String(idx)}>
                        {t("tools.students.detail.memorialLobby.lobby", {
                          index: idx + 1,
                        })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {version && (
                <Select
                  value={version}
                  onValueChange={(value) =>
                    setSelectedVersion(value as LobbyVersion)
                  }
                  onOpenChange={setMenuOpen}
                >
                  <SelectTrigger
                    className={cn(OVERLAY_BUTTON_CLASS, "h-8 w-auto")}
                    aria-label={t(
                      "tools.students.detail.memorialLobby.versionLabel",
                    )}
                  >
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent
                    container={isFullscreen ? containerRef.current : undefined}
                  >
                    {versions.map((v) => (
                      <SelectItem key={v} value={v}>
                        {t(`tools.students.detail.memorialLobby.versions.${v}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {status === "ready" && animations.length > 0 && (
                <Select
                  value={animation ?? SEQUENCE}
                  onValueChange={selectAnimation}
                  onOpenChange={setMenuOpen}
                >
                  <SelectTrigger
                    className={cn(
                      OVERLAY_BUTTON_CLASS,
                      "h-8 w-auto max-w-[min(12rem,100%)]",
                    )}
                    aria-label={t(
                      "tools.students.detail.memorialLobby.animation",
                    )}
                  >
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent
                    // The page's body isn't shown in fullscreen.
                    container={isFullscreen ? containerRef.current : undefined}
                  >
                    <SelectItem value={SEQUENCE}>
                      {t("tools.students.detail.memorialLobby.sequence")}
                    </SelectItem>

                    {hasTalks && (
                      <SelectItem value={SCENARIO}>
                        {t("tools.students.detail.memorialLobby.scenario")}
                      </SelectItem>
                    )}

                    {animations.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.id}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {hasTalks && manifest && hasKoreanVoice(manifest) && (
                <Select
                  value={voice}
                  onValueChange={(value) =>
                    changeSettings({
                      voice: value as LobbyVoice,
                    })
                  }
                  onOpenChange={setMenuOpen}
                >
                  <SelectTrigger
                    className={cn(OVERLAY_BUTTON_CLASS, "h-8 w-auto")}
                    aria-label={t(
                      "tools.students.detail.memorialLobby.voiceLabel",
                    )}
                  >
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent
                    container={isFullscreen ? containerRef.current : undefined}
                  >
                    {LOBBY_VOICES.map((v) => (
                      <SelectItem key={v} value={v}>
                        {t(`tools.students.detail.memorialLobby.voices.${v}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}

          {status === "ready" && (
            <div
              // Presses on the controls shouldn't touch the student.
              onPointerDown={(event) => event.stopPropagation()}
              className="pointer-events-auto ml-auto flex shrink-0 items-center gap-1.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100"
            >
              {(hasBgm || hasTalks) && (
                <VolumeControl
                  volume={volume}
                  onVolumeChange={changeVolume}
                  onVolumeCommit={commitVolume}
                  onToggleMuted={toggleMuted}
                  muteLabel={muteLabel}
                  sliderLabel={t("tools.students.detail.memorialLobby.volume")}
                  className={OVERLAY_BUTTON_CLASS}
                />
              )}

              {hasTalks && (
                <Button
                  variant="outline"
                  size="icon-sm"
                  className={OVERLAY_BUTTON_CLASS}
                  onClick={() =>
                    changeSettings({
                      clickToTalk: !clickToTalk,
                    })
                  }
                  title={clickToTalkLabel}
                >
                  {clickToTalk ? (
                    <MessageCircleIcon />
                  ) : (
                    <MessageCircleOffIcon />
                  )}

                  <span className="sr-only">{clickToTalkLabel}</span>
                </Button>
              )}

              <Button
                variant="outline"
                size="icon-sm"
                className={OVERLAY_BUTTON_CLASS}
                onClick={copyScreenshot}
                disabled={copied}
                title={t("tools.students.detail.memorialLobby.screenshot")}
              >
                {copied ? <CheckIcon /> : <CameraIcon />}

                <span className="sr-only">
                  {t("tools.students.detail.memorialLobby.screenshot")}
                </span>
              </Button>

              <Button
                variant="outline"
                size="icon-sm"
                className={OVERLAY_BUTTON_CLASS}
                onClick={openVideoDialog}
                title={videoLabel}
              >
                <FilmIcon />

                <span className="sr-only">{videoLabel}</span>
              </Button>

              {canFullscreen && (
                <Button
                  variant="outline"
                  size="icon-sm"
                  className={OVERLAY_BUTTON_CLASS}
                  onClick={toggleFullscreen}
                  title={fullscreenLabel}
                >
                  {isFullscreen ? <MinimizeIcon /> : <MaximizeIcon />}

                  <span className="sr-only">{fullscreenLabel}</span>
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {status === "ready" && !compact && !hideTips && <MemorialLobbyTips />}

      {SHOW_DEBUG_TOOLS &&
        showZonesProp === undefined &&
        status === "ready" && (
          <div className="flex flex-wrap items-center gap-3 rounded-md border border-dashed px-3 py-2 text-xs">
            <span className="text-muted-foreground font-semibold uppercase">
              Debug
            </span>

            <Button
              variant={showZones ? "default" : "outline"}
              size="xs"
              aria-pressed={showZones}
              onClick={() => setShowZones((show) => !show)}
            >
              Show touch areas
            </Button>

            {showZones &&
              ZONE_LEGEND.map(({ label, color }) => (
                <span key={label} className="inline-flex items-center gap-1">
                  <span
                    className="size-2.5 rounded-full"
                    style={{
                      backgroundColor: color,
                    }}
                  />

                  {label}
                </span>
              ))}
          </div>
        )}
    </div>
  );
}
