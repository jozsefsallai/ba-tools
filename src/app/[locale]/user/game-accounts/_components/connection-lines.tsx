"use client";

import { useDndMonitor } from "@dnd-kit/core";
import { getEventCoordinates } from "@dnd-kit/utilities";
import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

const MIN_BEND = 32;

const LINE_CLASS = "fill-none stroke-primary stroke-2";

type PortSide = "record" | "account";

type Point = {
  x: number;
  y: number;
};

type ConnectionLine = {
  recordId: string;
  path: string;
};

type ConnectionPortProps = {
  side: PortSide;
  recordId?: string;
  connected: boolean;
  mismatched?: boolean;
};

type ConnectionLinesProps = {
  boardRef: RefObject<HTMLElement | null>;
  recordIds: string[];
  mismatchedIds: string[];
  activeId: string | null;
  dragging: boolean;
};

function linePath(from: Point, to: Point) {
  const bend = Math.max(MIN_BEND, Math.abs(to.x - from.x) / 2);

  return `M ${from.x} ${from.y} C ${from.x + bend} ${from.y}, ${to.x - bend} ${to.y}, ${to.x} ${to.y}`;
}

function portId(side: PortSide, recordId: string) {
  return `${side}:${recordId}`;
}

function portCenter(
  board: HTMLElement,
  side: PortSide,
  recordId: string,
): Point | null {
  const port = board.querySelector(`[data-port="${portId(side, recordId)}"]`);
  const rect = port?.getBoundingClientRect();

  // Ports are hidden on a narrow board
  if (!rect || rect.width === 0) {
    return null;
  }

  const origin = board.getBoundingClientRect();

  return {
    x: Math.round(rect.left + rect.width / 2 - origin.left),
    y: Math.round(rect.top + rect.height / 2 - origin.top),
  };
}

function measureLines(board: HTMLElement, recordIds: string[]) {
  const lines: ConnectionLine[] = [];

  for (const recordId of recordIds) {
    const from = portCenter(board, "record", recordId);
    const to = portCenter(board, "account", recordId);

    if (from && to) {
      lines.push({
        recordId,
        path: linePath(from, to),
      });
    }
  }

  return lines;
}

function isSameLines(a: ConnectionLine[], b: ConnectionLine[]) {
  return (
    a.length === b.length &&
    a.every(
      ({ recordId, path }, index) =>
        recordId === b[index].recordId && path === b[index].path,
    )
  );
}

export function ConnectionPort({
  side,
  recordId,
  connected,
  mismatched = false,
}: ConnectionPortProps) {
  return (
    <span
      aria-hidden
      data-port={recordId && portId(side, recordId)}
      className={cn(
        "pointer-events-none absolute top-1/2 z-20 hidden h-3.5 w-2 -translate-y-1/2 skew-x-[-11deg] rounded-[2px] border border-muted-foreground bg-background @2xl:block",
        side === "record" ? "-right-1" : "-left-1",
        connected && "border-primary bg-primary",
        mismatched && "border-amber-500 bg-amber-500",
      )}
    />
  );
}

function DraggedLine({ boardRef }: Pick<ConnectionLinesProps, "boardRef">) {
  const start = useRef<Point | null>(null);

  const [path, setPath] = useState<string | null>(null);

  function clear() {
    start.current = null;
    setPath(null);
  }

  useDndMonitor({
    onDragStart: ({ activatorEvent }) => {
      const pointer = getEventCoordinates(activatorEvent);
      const origin = boardRef.current?.getBoundingClientRect();

      start.current =
        pointer && origin
          ? {
              x: pointer.x - origin.left,
              y: pointer.y - origin.top,
            }
          : null;
    },
    onDragMove: ({ active, delta }) => {
      const board = boardRef.current;
      const from = board && portCenter(board, "record", String(active.id));

      if (!from || !start.current) {
        return;
      }

      setPath(
        linePath(from, {
          x: start.current.x + delta.x,
          y: start.current.y + delta.y,
        }),
      );
    },
    onDragEnd: clear,
    onDragCancel: clear,
  });

  return path && <path d={path} className={LINE_CLASS} />;
}

export function ConnectionLines({
  boardRef,
  recordIds,
  mismatchedIds,
  activeId,
  dragging,
}: ConnectionLinesProps) {
  const [lines, setLines] = useState<ConnectionLine[]>([]);

  function measure() {
    if (!boardRef.current) {
      return;
    }

    const next = measureLines(boardRef.current, recordIds);

    setLines((current) => (isSameLines(current, next) ? current : next));
  }

  const handleResize = useEffectEvent(measure);

  // Any change to the board can move a port, so every render measures again
  useLayoutEffect(measure);

  useEffect(() => {
    const board = boardRef.current;

    if (!board) {
      return;
    }

    const observer = new ResizeObserver(() => handleResize());

    // The columns too, since the shorter one can grow without the board
    for (const element of [
      board,
      ...board.children,
    ]) {
      observer.observe(element);
    }

    return () => observer.disconnect();
  }, [
    boardRef,
  ]);

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 hidden size-full overflow-visible @2xl:block"
    >
      {lines.map(({ recordId, path }) => (
        <path
          key={recordId}
          d={path}
          pathLength={1}
          className={cn(
            LINE_CLASS,
            "transition-opacity duration-150 motion-safe:animate-[connection-line_450ms_cubic-bezier(0.16,1,0.3,1)]",
            mismatchedIds.includes(recordId) && "stroke-amber-500",
            (dragging || (activeId && activeId !== recordId)) && "opacity-20",
          )}
        />
      ))}

      <DraggedLine boardRef={boardRef} />
    </svg>
  );
}
