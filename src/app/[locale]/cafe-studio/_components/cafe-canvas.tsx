"use client";

import { useTranslations } from "next-intl";
import { type RefObject, useEffect, useRef, useState } from "react";
import { useCafeData } from "@/app/[locale]/cafe-studio/_lib/cafe-data";
import { cafeAssets } from "@/lib/cafe-studio/assets";
import type { PieceIndex } from "@/lib/cafe-studio/layout";
import { type GraphicsChoice, sceneQuality } from "@/lib/cafe-studio/quality";
import type {
  CafeScene,
  CafeSceneCallbacks,
  CafeSceneState,
  CafeView,
} from "@/lib/cafe-studio/scene";

type CafeCanvasProps = CafeSceneState & {
  sceneRef: RefObject<CafeScene | null>;
  view: CafeView;
  graphics: GraphicsChoice;
  callbacks: CafeSceneCallbacks;
};

function backgroundUrl(index: PieceIndex, id: number | null) {
  const picture = id === null ? null : index.get(id)?.models.main;

  return picture ? cafeAssets.url(picture, "webp") : null;
}

export function CafeCanvas({
  sceneRef,
  layout,
  selectedKey,
  isEditable,
  students,
  view,
  graphics,
  callbacks,
}: CafeCanvasProps) {
  const t = useTranslations();

  const { index } = useCafeData();

  const background = backgroundUrl(index, layout.room.background);

  const [failed, setFailed] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const state = {
    layout,
    selectedKey,
    isEditable,
    students,
  };

  // The scene outlives renders, so it reads these when something happens
  const latest = useRef({
    state,
    view,
    callbacks,
  });

  useEffect(() => {
    latest.current = {
      state,
      view,
      callbacks,
    };
  });

  useEffect(() => {
    sceneRef.current?.update(latest.current.state);
  }, [
    layout,
    selectedKey,
    isEditable,
    students,
    sceneRef,
  ]);

  useEffect(() => {
    sceneRef.current?.setView(view);
  }, [
    view,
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
        const { CafeScene } = await import("@/lib/cafe-studio/scene");

        if (cancelled) {
          return;
        }

        const { current } = latest;
        const quality = sceneQuality(graphics);

        const scene = new CafeScene(target, index, current.state, quality, {
          onSelect: (key) => latest.current.callbacks.onSelect?.(key),
          onMove: (key, spot) => latest.current.callbacks.onMove?.(key, spot),
          onActivity: (activity) =>
            latest.current.callbacks.onActivity?.(activity),
          onHeadpat: (id, from) =>
            latest.current.callbacks.onHeadpat?.(id, from),
          onPickUp: (id, from) => latest.current.callbacks.onPickUp?.(id, from),
          onStick: (stick) => latest.current.callbacks.onStick?.(stick),
          onReach: (reach) => latest.current.callbacks.onReach?.(reach),
          onHold: (id) => latest.current.callbacks.onHold?.(id),
          onNoclip: (isOn) => latest.current.callbacks.onNoclip?.(isOn),
        });

        sceneRef.current = scene;
        scene.setView(current.view);
        observer.observe(target);
        setFailed(false);
      } catch {
        if (!cancelled) {
          setFailed(true);
        }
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
    index,
    graphics,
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
        // The antialiasing of a canvas can't be changed later
        key={graphics}
        ref={canvasRef}
        // First person takes the focus, so the arrow keys don't move anything else
        tabIndex={-1}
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
