import { type RefObject, useEffect, useState } from "react";
import { useStoredToggle } from "@/hooks/use-stored-toggle";
import type { FrameStats as Stats } from "@/lib/cafe-studio/frame-meter";
import type { CafeScene } from "@/lib/cafe-studio/scene";

const REFRESH_MS = 500;
const OPEN_KEY = "jbat_cafe_studio_frame_stats";

type FrameStatsProps = {
  sceneRef: RefObject<CafeScene | null>;
};

function formatMs(ms: number | null) {
  return ms === null ? "-" : `${ms.toFixed(1)} ms`;
}

function rowsOf(stats: Stats) {
  return [
    [
      "Frame",
      formatMs(stats.frameMs),
    ],
    [
      "Slowest",
      formatMs(stats.worstMs),
    ],
    [
      "JavaScript",
      formatMs(stats.cpuMs),
    ],
    [
      "Draw calls",
      Math.round(stats.drawCalls).toLocaleString("en"),
    ],
    [
      "Triangles",
      Math.round(stats.triangles).toLocaleString("en"),
    ],
    [
      "Shadows",
      `${stats.shadowsPerSecond}/s`,
    ],
    [
      "Resolution",
      `${stats.width} x ${stats.height} (${stats.pixelRatio.toFixed(2)}x)`,
    ],
    [
      "Textures",
      stats.textures,
    ],
    [
      "Geometries",
      stats.geometries,
    ],
  ] as const;
}

/** Only shown in development, so it isn't translated. */
export function FrameStats({ sceneRef }: FrameStatsProps) {
  const [isOpen, setIsOpen] = useStoredToggle(OPEN_KEY, false);

  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    const timer = window.setInterval(
      () => setStats(sceneRef.current?.readStats() ?? null),
      REFRESH_MS,
    );

    return () => window.clearInterval(timer);
  }, [
    sceneRef,
  ]);

  if (!stats) {
    return null;
  }

  return (
    <button
      type="button"
      className="absolute top-20 left-3 rounded-md bg-black/70 px-2 py-1 text-left font-mono text-xs text-white"
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => setIsOpen(!isOpen)}
    >
      {stats.fps} fps
      {isOpen && (
        <span className="mt-1 grid grid-cols-[auto_auto] gap-x-3">
          {rowsOf(stats).map(([name, value]) => (
            <span key={name} className="contents">
              <span className="text-white/60">{name}</span>
              <span className="text-right tabular-nums">{value}</span>
            </span>
          ))}
        </span>
      )}
    </button>
  );
}
