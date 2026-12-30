"use client";

import Image from "next/image";
import {
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import planaStill from "@/assets/plana/plana-still.webp";
import { useMediaQuery } from "@/hooks/use-media-query";
import { clamp } from "@/lib/math";
import { Plana, type PlanaArea, type PlanaCheekSide } from "@/lib/plana";
import type { PlanaExpression } from "@/lib/plana-expressions";
import type { PlanaLabels } from "@/lib/plana-labels";
import { PLANA_HEIGHT, PLANA_WIDTH } from "@/lib/plana-size";
import { cn } from "@/lib/utils";

const WIDE_WINDOW_QUERY = "(min-width: 1780px)";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

const NARROW_WINDOW_SCALE = 0.75;

const MIN_RESOLUTION = 1;
const MAX_RESOLUTION = 3;

const TOUCH_KEYS = [
  " ",
  "Enter",
];

const POINTER_SOURCE = "pointer";

const TOUCH_AREA_CLASSES =
  "pointer-events-auto absolute cursor-grab touch-none rounded-full outline-none [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing";

type TouchAreas = NonNullable<Awaited<ReturnType<Plana["load"]>>>;

type CheekButtonProps = {
  area: PlanaArea;
  label: string;
  onPinch: (event: PointerEvent<HTMLButtonElement>) => void;
  onKeyPinch: () => void;
  onPull: (event: PointerEvent<HTMLButtonElement>) => void;
  onRelease: () => void;
};

export type PlanaCanvasProps = {
  centered?: boolean;

  /** How much a CSS transform around it scales it, to keep it sharp. */
  displayScale?: number;

  expression?: PlanaExpression;

  /** Always 500x850 and laid out by its parent, not fixed to the window. */
  inline?: boolean;

  // Passed in, as the root 404 page has no translations to read them from.
  labels: PlanaLabels;
};

// Moving the window to another screen can change the ratio without a resize.
// A query only matches one ratio, so each change needs a new one.
function subscribeToPixelRatio(onChange: () => void) {
  let query: MediaQueryList;

  function watch() {
    query = window.matchMedia(`(resolution: ${getPixelRatio()}dppx)`);
    query.addEventListener("change", handleChange);
  }

  function handleChange() {
    query.removeEventListener("change", handleChange);
    watch();
    onChange();
  }

  watch();

  return () => query.removeEventListener("change", handleChange);
}

function getPixelRatio() {
  return window.devicePixelRatio || 1;
}

// Each finger is its own pointer, and two can hold a cheek each.
function getPointerSource(event: PointerEvent) {
  return `${POINTER_SOURCE}-${event.pointerId}`;
}

function getAreaStyle({ x, y, width, height }: PlanaArea) {
  return {
    left: `${(x / PLANA_WIDTH) * 100}%`,
    top: `${(y / PLANA_HEIGHT) * 100}%`,
    width: `${(width / PLANA_WIDTH) * 100}%`,
    height: `${(height / PLANA_HEIGHT) * 100}%`,
  };
}

function CheekButton({
  area,
  label,
  onPinch,
  onKeyPinch,
  onPull,
  onRelease,
}: CheekButtonProps) {
  // The key or pointer that pinches it, so that only letting go of it stops.
  const sourceRef = useRef<string | null>(null);

  function release() {
    if (sourceRef.current !== null) {
      sourceRef.current = null;
      onRelease();
    }
  }

  function releaseFrom(source: string) {
    if (sourceRef.current === source) {
      release();
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0 || sourceRef.current !== null) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    sourceRef.current = getPointerSource(event);
    onPinch(event);
  }

  function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (sourceRef.current === getPointerSource(event)) {
      onPull(event);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!TOUCH_KEYS.includes(event.key)) {
      return;
    }

    event.preventDefault();

    if (sourceRef.current === null) {
      sourceRef.current = event.key;
      onKeyPinch();
    }
  }

  return (
    <button
      type="button"
      aria-label={label}
      className={TOUCH_AREA_CLASSES}
      style={getAreaStyle(area)}
      onBlur={release}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={handleKeyDown}
      onKeyUp={(event) => releaseFrom(event.key)}
      onLostPointerCapture={(event) => releaseFrom(getPointerSource(event))}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
    />
  );
}

export function PlanaCanvas({
  centered,
  displayScale = 1,
  expression = "idle",
  inline = false,
  labels,
}: PlanaCanvasProps) {
  const isWideWindow = useMediaQuery(WIDE_WINDOW_QUERY);
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);

  const pixelRatio = useSyncExternalStore(
    subscribeToPixelRatio,
    getPixelRatio,
    () => 1,
  );

  const [touchAreas, setTouchAreas] = useState<TouchAreas | null>(null);
  const [failed, setFailed] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const headRef = useRef<HTMLButtonElement>(null);
  const planaRef = useRef<Plana | null>(null);
  const lastPointerXRef = useRef(0);

  // The key or pointer that pats her, so that only letting go of it stops.
  const patSourceRef = useRef<string | null>(null);

  const scale = inline || isWideWindow ? 1 : NARROW_WINDOW_SCALE;

  const resolution = clamp(
    displayScale * pixelRatio,
    MIN_RESOLUTION,
    MAX_RESOLUTION,
  );

  // Only starts her: the effects below pass on what changes later.
  useEffect(() => {
    if (!canvasRef.current) {
      return;
    }

    let plana: Plana | null = null;

    function stop() {
      plana?.destroy();
      plana = null;
      planaRef.current = null;
    }

    function handleError(error: unknown) {
      console.error("Failed to show Plana", error);
      stop();
      setFailed(true);
    }

    try {
      plana = new Plana(canvasRef.current, {
        expression,
        reducedMotion,
        resolution,
        scale,
      });
    } catch (error) {
      // Thrown when the browser has no WebGL.
      handleError(error);

      return;
    }

    planaRef.current = plana;

    plana.load().then(setTouchAreas, handleError);

    return stop;
  }, []);

  useEffect(() => {
    planaRef.current?.setExpression(expression);
  }, [
    expression,
  ]);

  useEffect(() => {
    planaRef.current?.setReducedMotion(reducedMotion);
  }, [
    reducedMotion,
  ]);

  useEffect(() => {
    planaRef.current?.setScale(scale);
    planaRef.current?.setResolution(resolution);
  }, [
    resolution,
    scale,
  ]);

  useEffect(() => {
    function handlePointerMove(event: globalThis.PointerEvent) {
      const head = headRef.current?.getBoundingClientRect();

      if (!head || event.pointerType !== "mouse") {
        return;
      }

      planaRef.current?.lookTowards({
        x: event.clientX - (head.left + head.width / 2),
        y: event.clientY - (head.top + head.height / 2),
      });
    }

    function handlePointerLeave() {
      planaRef.current?.lookTowards(null);
    }

    const root = document.documentElement;

    window.addEventListener("pointermove", handlePointerMove);
    root.addEventListener("pointerleave", handlePointerLeave);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      root.removeEventListener("pointerleave", handlePointerLeave);
    };
  }, []);

  function startPat(source: string) {
    if (patSourceRef.current !== null) {
      return;
    }

    patSourceRef.current = source;
    planaRef.current?.startPat();
  }

  function endPat() {
    patSourceRef.current = null;
    planaRef.current?.endPat();
  }

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) {
      return;
    }

    // Keeps the pat going when the hand slips off her head.
    event.currentTarget.setPointerCapture(event.pointerId);
    lastPointerXRef.current = event.clientX;
    startPat(POINTER_SOURCE);
  }

  function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
    planaRef.current?.rub(event.clientX - lastPointerXRef.current);
    lastPointerXRef.current = event.clientX;
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!TOUCH_KEYS.includes(event.key)) {
      return;
    }

    event.preventDefault();
    startPat(event.key);
  }

  function handleKeyUp(event: KeyboardEvent<HTMLButtonElement>) {
    if (patSourceRef.current === event.key) {
      endPat();
    }
  }

  function handlePointerEnd() {
    if (patSourceRef.current === POINTER_SOURCE) {
      endPat();
    }
  }

  function getCanvasPoint(event: PointerEvent) {
    const canvas = canvasRef.current?.getBoundingClientRect();

    if (!canvas) {
      return null;
    }

    return {
      x: ((event.clientX - canvas.left) / canvas.width) * PLANA_WIDTH,
      y: ((event.clientY - canvas.top) / canvas.height) * PLANA_HEIGHT,
    };
  }

  function startPinch(side: PlanaCheekSide, event: PointerEvent) {
    const point = getCanvasPoint(event);

    if (point) {
      planaRef.current?.startPinch(side, point);
    }
  }

  function pullCheek(side: PlanaCheekSide, event: PointerEvent) {
    const point = getCanvasPoint(event);

    if (point) {
      planaRef.current?.pullCheek(side, point);
    }
  }

  return (
    <div
      className={cn("pointer-events-none select-none", {
        relative: inline,
        "fixed bottom-0 z-20": !inline,
        "-right-8": !inline && !centered,
        "left-1/2 -translate-x-1/2": !inline && centered,
      })}
      style={{
        width: PLANA_WIDTH * scale,
        height: PLANA_HEIGHT * scale,
      }}
    >
      {failed ? (
        <Image
          src={planaStill}
          alt=""
          className="size-full"
          draggable={false}
          unoptimized
        />
      ) : (
        <canvas
          ref={canvasRef}
          className={cn(
            "transition-opacity duration-300 motion-reduce:transition-none",
            !touchAreas && "opacity-0",
          )}
        />
      )}

      {touchAreas && (
        <>
          <button
            ref={headRef}
            type="button"
            aria-label={labels.headpat}
            className={TOUCH_AREA_CLASSES}
            style={getAreaStyle(touchAreas.head)}
            onBlur={endPat}
            onContextMenu={(event) => event.preventDefault()}
            onKeyDown={handleKeyDown}
            onKeyUp={handleKeyUp}
            onLostPointerCapture={handlePointerEnd}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
          />

          <CheekButton
            area={touchAreas.leftCheek}
            label={labels.leftCheek}
            onPinch={(event) => startPinch("left", event)}
            onKeyPinch={() => planaRef.current?.startKeyPinch("left")}
            onPull={(event) => pullCheek("left", event)}
            onRelease={() => planaRef.current?.endPinch("left")}
          />

          <CheekButton
            area={touchAreas.rightCheek}
            label={labels.rightCheek}
            onPinch={(event) => startPinch("right", event)}
            onKeyPinch={() => planaRef.current?.startKeyPinch("right")}
            onPull={(event) => pullCheek("right", event)}
            onRelease={() => planaRef.current?.endPinch("right")}
          />
        </>
      )}
    </div>
  );
}
