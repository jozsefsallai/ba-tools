"use client";

import {
  CameraIcon,
  CheckIcon,
  FilmIcon,
  LoaderCircleIcon,
  MaximizeIcon,
  MinimizeIcon,
  PlayIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { MemorialLobbyVideoDialog } from "@/app/[locale]/students/[id]/_components/memorial-lobby-video-dialog";
import {
  type LobbyVersion,
  listLobbyVersions,
} from "@/app/[locale]/students/[id]/_lib/lobby-versions";
import { useBgmVolume } from "@/app/[locale]/students/[id]/_lib/use-bgm-volume";
import { VolumeControl } from "@/components/common/volume-control";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { track } from "@/lib/analytics/posthog.client";
import { BgmPlayer, fetchMemorialLobbyBgm } from "@/lib/memorial-lobby/bgm";
import type {
  MemorialLobbyAnimation,
  MemorialLobbyRenderer,
  TouchMode,
} from "@/lib/memorial-lobby/renderer";
import type { ResolvedMemorialLobby } from "@/lib/student-spine";
import { cn } from "@/lib/utils";

const SHOW_DEBUG_TOOLS = process.env.NODE_ENV !== "production";

const SCREENSHOT_KEY = "s";

/** The animation select's value for the lobby's own sequence. */
const SEQUENCE = "sequence";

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

type VideoDialogState = {
  open: boolean;
  playbackLength: MemorialLobbyRenderer["playbackLength"];
  nativeSize: MemorialLobbyRenderer["nativeSize"];
};

type MemorialLobbyViewerProps = {
  lobbies: ResolvedMemorialLobby[];
  posterUrl: string;
  studentId?: string;
  autoPlay?: boolean;
  compact?: boolean;
  showZones?: boolean;
};

function pointerPosition(event: PointerEvent<HTMLDivElement>) {
  const rect = event.currentTarget.getBoundingClientRect();

  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
}

export function MemorialLobbyViewer({
  lobbies,
  posterUrl,
  studentId,
  autoPlay = false,
  compact = false,
  showZones: showZonesProp,
}: MemorialLobbyViewerProps) {
  const t = useTranslations();

  const { volume, changeVolume, commitVolume, toggleMuted } = useBgmVolume();

  const [status, setStatus] = useState<Status>(autoPlay ? "loading" : "idle");
  const [lobbyIndex, setLobbyIndex] = useState(0);

  const [selectedVersion, setSelectedVersion] = useState<LobbyVersion | null>(
    null,
  );

  const [animations, setAnimations] = useState<MemorialLobbyAnimation[]>([]);
  const [animation, setAnimation] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [video, setVideo] = useState<VideoDialogState | null>(null);
  const [localShowZones, setShowZones] = useState(false);
  const [cursor, setCursor] = useState<Cursor>("default");
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [hasBgm, setHasBgm] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<MemorialLobbyRenderer | null>(null);
  const touchModeRef = useRef<TouchMode | null>(null);
  const scrollBeforeFullscreenRef = useRef<number | null>(null);
  const bgmPlayerRef = useRef<BgmPlayer | null>(null);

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

  const fullscreenLabel = isFullscreen
    ? t("tools.students.detail.memorialLobby.exitFullscreen")
    : t("tools.students.detail.memorialLobby.fullscreen");

  const muteLabel =
    volume === 0
      ? t("tools.students.detail.memorialLobby.unmute")
      : t("tools.students.detail.memorialLobby.mute");

  useEffect(() => {
    function handleVisibilityChange() {
      bgmPlayerRef.current?.setSuspended(document.hidden);
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      bgmPlayerRef.current?.destroy();
      bgmPlayerRef.current = null;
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

    // A new renderer starts with the lobby's sequence.
    setAnimation(null);

    (async () => {
      try {
        const { MemorialLobbyRenderer } = await import(
          "@/lib/memorial-lobby/renderer"
        );

        if (cancelled) {
          return;
        }

        renderer = new MemorialLobbyRenderer(
          canvas,
          container.clientWidth,
          container.clientHeight,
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
      observer.disconnect();
      renderer?.destroy();

      if (rendererRef.current === renderer) {
        rendererRef.current = null;
      }
    };
  }, [
    status === "idle",
    lobby,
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
    bgmPlayerRef.current?.setVolume(volume);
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

  function start() {
    setStatus("loading");

    // Made in the click, so browsers let it play. Grids of lobbies stay quiet.
    if (!compact && !bgmPlayerRef.current) {
      try {
        bgmPlayerRef.current = new BgmPlayer(volume);
      } catch (err) {
        console.error("Failed to start audio", err);
      }
    }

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
    setCursor("default");
    touchModeRef.current = null;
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

    setVideo({
      open: true,
      playbackLength: renderer.playbackLength,
      nativeSize: renderer.nativeSize,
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

    if (status !== "ready" || !renderer?.canTouch || event.button !== 0) {
      return;
    }

    const { x, y } = pointerPosition(event);

    const mode = renderer.startTouch(x, y);

    if (!mode) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    touchModeRef.current = mode;
    setCursor(mode === "look" ? "default" : "grabbing");
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const renderer = rendererRef.current;

    if (status !== "ready" || !renderer) {
      return;
    }

    const { x, y } = pointerPosition(event);

    if (touchModeRef.current) {
      renderer.moveTouch(x, y);
    } else if (event.pointerType === "mouse") {
      setCursor(
        renderer.canTouch && renderer.isOverSpot(x, y) ? "grab" : "default",
      );
    }
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (!touchModeRef.current) {
      return;
    }

    const renderer = rendererRef.current;

    touchModeRef.current = null;
    renderer?.endTouch();

    const { x, y } = pointerPosition(event);

    setCursor(
      event.pointerType === "mouse" && renderer?.isOverSpot(x, y)
        ? "grab"
        : "default",
    );
  }

  function handleVideoOpenChange(open: boolean) {
    setVideo((current) =>
      current
        ? {
            ...current,
            open,
          }
        : null,
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onLostPointerCapture={handlePointerUp}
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

                    {animations.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.id}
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
              {hasBgm && (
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
                title={t("tools.students.detail.memorialLobby.video.title")}
              >
                <FilmIcon />

                <span className="sr-only">
                  {t("tools.students.detail.memorialLobby.video.title")}
                </span>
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

      {status === "ready" && !compact && (
        <p className="text-muted-foreground text-xs">
          {t("tools.students.detail.memorialLobby.hint")}
        </p>
      )}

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

      {video && (
        <MemorialLobbyVideoDialog
          open={video.open}
          onOpenChange={handleVideoOpenChange}
          lobby={lobby}
          lobbyIndex={lobbyIndex}
          lobbyCount={lobbies.length}
          version={version}
          animation={animation}
          playbackLength={video.playbackLength}
          nativeSize={video.nativeSize}
          studentId={studentId}
        />
      )}
    </div>
  );
}
