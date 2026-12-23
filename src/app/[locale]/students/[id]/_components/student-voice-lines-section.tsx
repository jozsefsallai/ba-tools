"use client";

import {
  CheckIcon,
  LinkIcon,
  LoaderCircleIcon,
  PlayIcon,
  SquareIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { DetailSection } from "@/app/[locale]/students/[id]/_components/detail-section";
import {
  useVoiceLinePlayer,
  waveformKey,
} from "@/app/[locale]/students/[id]/_lib/use-voice-line-player";
import {
  captionText,
  groupVoiceLines,
  type VoiceLineEntry,
} from "@/app/[locale]/students/[id]/_lib/voice-lines";
import { waveformPath } from "@/app/[locale]/students/[id]/_lib/waveform";
import { PanelTab, PanelTabList } from "@/components/common/panel-tabs";
import { SpoilerNotice } from "@/components/common/spoiler-notice";
import { VolumeControl } from "@/components/common/volume-control";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useVoiceSettings } from "@/hooks/use-voice-settings";
import type {
  StudentVoiceManifest,
  VoiceTranscript,
} from "@/lib/game-data/contract";
import {
  fetchVoiceManifest,
  LOBBY_VOICES,
  type LobbyTextLanguage,
  type LobbyVoice,
  voiceFolder,
} from "@/lib/memorial-lobby/voice";
import { buildVoiceLineUrl } from "@/lib/url";
import { cn } from "@/lib/utils";

const GAME_VERSIONS = [
  "jp",
  "global",
] as const;

const COPIED_RESET_MS = 2000;

type GameVersion = (typeof GAME_VERSIONS)[number];

type ManifestState =
  | {
      status: "loading";
    }
  | {
      status: "failed";
    }
  | {
      status: "ready";
      manifest: StudentVoiceManifest;
    };

type VoiceLineRowProps = {
  entry: VoiceLineEntry;
  urls: string[];
  textLanguage: LobbyTextLanguage;
  waveform: number[] | null;
  playing: boolean;
  loading: boolean;
  progress: () => number;
  onPlay: () => void;
  onStop: () => void;
};

type VoiceLineWaveformProps = {
  levels: number[];
  playing: boolean;
  progress: () => number;
};

type VoiceLineListProps = {
  studentId: string;
  manifest: StudentVoiceManifest;
};

function useVoiceManifest(studentId: string): ManifestState {
  const [state, setState] = useState<ManifestState>({
    status: "loading",
  });

  useEffect(() => {
    let cancelled = false;

    setState({
      status: "loading",
    });

    fetchVoiceManifest(studentId)
      .then((manifest) => {
        if (!cancelled) {
          setState({
            status: "ready",
            manifest,
          });
        }
      })
      .catch((err) => {
        console.error("Failed to load voice lines", err);

        if (!cancelled) {
          setState({
            status: "failed",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    studentId,
  ]);

  return state;
}

function WaveformShape({
  path,
  points,
  className,
}: {
  path: string;
  points: number;
  className: string;
}) {
  return (
    <svg
      viewBox={`0 0 ${points - 1} 2`}
      preserveAspectRatio="none"
      className={cn("absolute inset-0 size-full", className)}
    >
      <path d={path} className="fill-current" />
    </svg>
  );
}

function VoiceLineWaveform({
  levels,
  playing,
  progress,
}: VoiceLineWaveformProps) {
  const playedRef = useRef<HTMLDivElement>(null);

  const path = useMemo(
    () => waveformPath(levels),
    [
      levels,
    ],
  );

  useEffect(() => {
    const played = playedRef.current;

    if (!played) {
      return;
    }

    if (!playing) {
      played.style.clipPath = "inset(0 100% 0 0)";
      return;
    }

    let frame = 0;

    function update() {
      if (played) {
        played.style.clipPath = `inset(0 ${(1 - progress()) * 100}% 0 0)`;
      }

      frame = requestAnimationFrame(update);
    }

    update();

    return () => cancelAnimationFrame(frame);
  }, [
    playing,
    progress,
  ]);

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 inset-y-2"
    >
      <WaveformShape
        path={path}
        points={levels.length}
        className="text-muted-foreground/10"
      />

      <div
        ref={playedRef}
        className="absolute inset-0"
        style={{
          clipPath: "inset(0 100% 0 0)",
        }}
      >
        <WaveformShape
          path={path}
          points={levels.length}
          className="text-sky-500/20 dark:text-sky-400/15"
        />
      </div>
    </div>
  );
}

function captionLanguage(
  hasGlobalRecordings: boolean,
  version: GameVersion,
  locale: string,
): LobbyTextLanguage {
  if (hasGlobalRecordings) {
    return version === "global" ? "en" : "jp";
  }

  return locale === "ja" ? "jp" : "en";
}

function Caption({
  caption,
  language,
}: {
  caption: VoiceTranscript;
  language: LobbyTextLanguage;
}) {
  const shown = captionText(caption, language);

  if (!shown) {
    return null;
  }

  return (
    <p
      lang={shown.language === "jp" ? "ja" : "en"}
      className="text-sm leading-relaxed whitespace-pre-line"
    >
      {shown.text}
    </p>
  );
}

function PlayButtonIcon({
  playing,
  loading,
}: {
  playing: boolean;
  loading: boolean;
}) {
  if (playing && loading) {
    return <LoaderCircleIcon className="animate-spin" />;
  }

  return playing ? (
    <SquareIcon className="fill-current" />
  ) : (
    <PlayIcon className="fill-current" />
  );
}

function CopyLinkButton({ urls }: { urls: string[] }) {
  const t = useTranslations();

  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }

    const timeout = setTimeout(() => setCopied(false), COPIED_RESET_MS);

    return () => clearTimeout(timeout);
  }, [
    copied,
  ]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(urls.join("\n"));
      setCopied(true);
    } catch (err) {
      console.error("Failed to copy voice line link", err);
      toast.error(t("tools.students.detail.voiceLines.linkCopyFailed"));
    }
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      className="text-muted-foreground relative size-8 shrink-0"
      aria-label={t(
        urls.length > 1
          ? "tools.students.detail.voiceLines.copyLinks"
          : "tools.students.detail.voiceLines.copyLink",
      )}
      title={t(
        urls.length > 1
          ? "tools.students.detail.voiceLines.copyLinks"
          : "tools.students.detail.voiceLines.copyLink",
      )}
      onClick={copyLink}
      disabled={urls.length === 0}
    >
      {copied ? <CheckIcon className="text-sky-500" /> : <LinkIcon />}
    </Button>
  );
}

function VoiceLineRow({
  entry,
  urls,
  textLanguage,
  waveform,
  playing,
  loading,
  progress,
  onPlay,
  onStop,
}: VoiceLineRowProps) {
  const t = useTranslations();

  const kindLabel = entry.kind
    ? t(`tools.students.detail.voiceLines.kinds.${entry.kind}`)
    : null;

  const label =
    kindLabel && entry.index !== null
      ? t("tools.students.detail.voiceLines.numbered", {
          label: kindLabel,
          index: entry.index,
        })
      : kindLabel;

  const hasCaption = entry.captions.some((caption) =>
    captionText(caption, textLanguage),
  );

  return (
    <li
      className={cn("relative flex items-start gap-3 px-3 py-2.5", {
        "bg-sky-50/60 dark:bg-sky-950/20": playing,
      })}
    >
      {waveform && (
        <VoiceLineWaveform
          levels={waveform}
          playing={playing && !loading}
          progress={progress}
        />
      )}

      <Button
        variant="outline"
        size="icon"
        className={cn(
          "relative size-8 shrink-0 rounded-full [&_svg:not([class*='size-'])]:size-3",
          playing
            ? "border-sky-500 bg-sky-500 text-white hover:bg-sky-600 hover:text-white dark:border-sky-500 dark:bg-sky-500 dark:hover:bg-sky-600"
            : "dark:bg-background dark:hover:bg-accent",
        )}
        aria-label={t(
          playing
            ? "tools.students.detail.voiceLines.stop"
            : "tools.students.detail.voiceLines.play",
        )}
        aria-pressed={playing}
        onClick={playing ? onStop : onPlay}
        disabled={urls.length === 0}
      >
        <PlayButtonIcon playing={playing} loading={loading} />
      </Button>

      <div className="relative flex min-w-0 flex-1 flex-col gap-1 pt-1">
        {label && (
          <span className="text-muted-foreground text-xs font-medium">
            {label}
          </span>
        )}

        {entry.captions.map((caption, idx) => (
          <Caption key={idx} caption={caption} language={textLanguage} />
        ))}

        {!hasCaption && (
          <span className="text-muted-foreground text-sm italic">
            {t("tools.students.detail.voiceLines.noCaption")}
          </span>
        )}
      </div>

      <CopyLinkButton urls={urls} />
    </li>
  );
}

function VoiceLineList({ studentId, manifest }: VoiceLineListProps) {
  const t = useTranslations();
  const locale = useLocale();

  const { voice, changeSettings } = useVoiceSettings();
  const player = useVoiceLinePlayer();

  const [version, setVersion] = useState<GameVersion>("jp");
  const [momoCallsRevealed, setMomoCallsRevealed] = useState(false);

  const groups = useMemo(
    () => groupVoiceLines(manifest),
    [
      manifest,
    ],
  );

  const hasKorean = manifest.lines.some((line) => line.audio.includes("kr"));

  const hasGlobalRecordings = manifest.lines.some((line) =>
    line.audio.includes("jp-global"),
  );

  const shownVoice: LobbyVoice = hasKorean ? voice : "jp";
  const isGlobal = hasGlobalRecordings && version === "global";
  const textLanguage = captionLanguage(hasGlobalRecordings, version, locale);

  function entryUrls(entry: VoiceLineEntry) {
    return entry.lines.flatMap((line) => {
      const folder = voiceFolder(line, shownVoice, isGlobal);

      return folder
        ? [
            buildVoiceLineUrl(folder, studentId, line.name),
          ]
        : [];
    });
  }

  function play(entry: VoiceLineEntry) {
    player.play(entry.key, entryUrls(entry)).catch((err) => {
      console.error("Failed to play voice line", err);
      toast.error(t("tools.students.detail.voiceLines.playError"));
    });
  }

  function changeVoice(value: string) {
    if (value) {
      player.stop();
      changeSettings({
        voice: value as LobbyVoice,
      });
    }
  }

  function changeVersion(value: string) {
    if (value) {
      player.stop();
      setVersion(value as GameVersion);
    }
  }

  return (
    <Tabs defaultValue={groups[0]?.category} className="gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {hasKorean && (
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={shownVoice}
            onValueChange={changeVoice}
            aria-label={t("tools.students.detail.voiceLines.voiceLabel")}
          >
            {LOBBY_VOICES.map((v) => (
              <ToggleGroupItem key={v} value={v}>
                {t(`tools.students.detail.voiceLines.voices.${v}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}

        {hasGlobalRecordings && (
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            value={version}
            onValueChange={changeVersion}
            aria-label={t("tools.students.detail.voiceLines.versionLabel")}
          >
            {GAME_VERSIONS.map((v) => (
              <ToggleGroupItem key={v} value={v}>
                {t(`tools.students.detail.voiceLines.versions.${v}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}

        <VolumeControl
          volume={player.volume.volume}
          onVolumeChange={player.volume.changeVolume}
          onVolumeCommit={player.volume.commitVolume}
          onToggleMuted={player.volume.toggleMuted}
          muteLabel={t(
            player.volume.volume === 0
              ? "tools.students.detail.voiceLines.unmute"
              : "tools.students.detail.voiceLines.mute",
          )}
          sliderLabel={t("tools.students.detail.voiceLines.volume")}
          className="ml-auto"
        />
      </div>

      {hasGlobalRecordings && (
        <p className="text-muted-foreground text-xs">
          {t("tools.students.detail.voiceLines.versionHint")}
        </p>
      )}

      <PanelTabList label={t("tools.students.detail.sections.voiceLines")}>
        {groups.map(({ category }) => (
          <PanelTab key={category} value={category}>
            {t(`tools.students.detail.voiceLines.categories.${category}`)}
          </PanelTab>
        ))}
      </PanelTabList>

      {groups.map(({ category, entries }) => {
        const hidden = category === "momoCall" && !momoCallsRevealed;

        return (
          <TabsContent
            key={category}
            value={category}
            className="relative overflow-hidden rounded-lg border"
          >
            <ol
              inert={hidden}
              className={cn(
                "max-h-[36rem] divide-y overflow-y-auto transition-[opacity,filter] duration-200",
                hidden && "min-h-48 opacity-60 blur-md select-none",
              )}
            >
              {entries.map((entry) => {
                const urls = entryUrls(entry);

                if (urls.length === 0 && entry.lines.length > 0) {
                  return null;
                }

                const playing = player.playingKey === entry.key;

                return (
                  <VoiceLineRow
                    key={entry.key}
                    entry={entry}
                    urls={urls}
                    textLanguage={textLanguage}
                    waveform={player.waveforms[waveformKey(urls)] ?? null}
                    playing={playing}
                    loading={playing && player.loading}
                    progress={player.progress}
                    onPlay={() => play(entry)}
                    onStop={player.stop}
                  />
                );
              })}
            </ol>

            {hidden && (
              <SpoilerNotice
                message={t("tools.students.detail.voiceLines.momoCallSpoiler")}
                revealLabel={t(
                  "tools.students.detail.voiceLines.revealMomoCalls",
                )}
                onReveal={() => setMomoCallsRevealed(true)}
              />
            )}
          </TabsContent>
        );
      })}
    </Tabs>
  );
}

export function StudentVoiceLinesSection({ studentId }: { studentId: string }) {
  const t = useTranslations();

  const state = useVoiceManifest(studentId);

  return (
    <DetailSection section="voiceLines">
      {state.status === "loading" && (
        <div className="bg-muted h-64 w-full animate-pulse rounded-lg border" />
      )}

      {state.status === "failed" && (
        <p className="text-muted-foreground text-sm">
          {t("tools.students.detail.voiceLines.error")}
        </p>
      )}

      {state.status === "ready" && (
        <VoiceLineList studentId={studentId} manifest={state.manifest} />
      )}
    </DetailSection>
  );
}
