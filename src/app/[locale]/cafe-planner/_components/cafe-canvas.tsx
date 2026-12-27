"use client";

import { useTranslations } from "next-intl";
import { type RefObject, useEffect, useRef, useState } from "react";
import {
  type CafeData,
  useCafeData,
} from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import { cafeAssetUrl } from "@/lib/cafe-planner/assets";
import type {
  CafeScene,
  CafeSceneCallbacks,
  CafeSceneState,
} from "@/lib/cafe-planner/scene";

type CafeCanvasProps = CafeSceneState & {
  sceneRef: RefObject<CafeScene | null>;
  /** Left out when the room can only be looked at. */
  callbacks?: CafeSceneCallbacks;
};

function backgroundUrl({ index }: CafeData, id: number | null) {
  const picture = id === null ? null : index.get(id)?.models.main;

  return picture ? cafeAssetUrl(picture, "webp") : null;
}

export function CafeCanvas({
  sceneRef,
  layout,
  selectedKey,
  callbacks,
}: CafeCanvasProps) {
  const t = useTranslations();

  const data = useCafeData();
  const background = backgroundUrl(data, layout.room.background);

  const [failed, setFailed] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  // The scene outlives renders, so it reads these when something happens
  const latest = useRef({
    layout,
    selectedKey,
    callbacks,
  });

  useEffect(() => {
    latest.current = {
      layout,
      selectedKey,
      callbacks,
    };

    sceneRef.current?.update({
      layout,
      selectedKey,
    });
  }, [
    layout,
    selectedKey,
    callbacks,
    sceneRef,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;

      if (width > 0 && height > 0) {
        sceneRef.current?.resize(width, height);
      }
    });

    let cancelled = false;

    async function start(target: HTMLCanvasElement) {
      try {
        const { CafeScene } = await import("@/lib/cafe-planner/scene");

        if (cancelled) {
          return;
        }

        sceneRef.current = new CafeScene(
          target,
          data.index,
          latest.current,
          latest.current.callbacks
            ? {
                onSelect: (key) => latest.current.callbacks?.onSelect(key),
                onMove: (key, spot) =>
                  latest.current.callbacks?.onMove(key, spot),
              }
            : null,
        );

        observer.observe(target);
      } catch {
        setFailed(true);
      }
    }

    void start(canvas);

    return () => {
      cancelled = true;
      observer.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [
    data,
    sceneRef,
  ]);

  return (
    <div className="absolute inset-0 overflow-hidden bg-muted">
      {background && (
        <img
          alt=""
          className="absolute inset-0 size-full object-cover"
          crossOrigin="anonymous"
          src={background}
        />
      )}

      <canvas
        ref={canvasRef}
        role="img"
        aria-label={t("tools.cafePlanner.view.label")}
        className="absolute inset-0 size-full touch-none outline-none"
      />

      {failed && (
        <p className="absolute inset-0 flex items-center justify-center bg-background/90 p-6 text-center text-muted-foreground">
          {t("tools.cafePlanner.view.unsupported")}
        </p>
      )}
    </div>
  );
}
