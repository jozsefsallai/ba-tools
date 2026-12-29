"use client";

import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { VList } from "virtua";
import type { CafePiece } from "@/lib/game-data/contract";

const MIN_TILE_WIDTH = 92;
const DEFAULT_COLUMNS = 3;

type PieceGridProps = {
  pieces: CafePiece[];
  children: (piece: CafePiece) => ReactNode;
};

/** A scrolling grid that only draws the rows in view: there are over a thousand pieces. */
export function PieceGrid({ pieces, children }: PieceGridProps) {
  const [columns, setColumns] = useState(DEFAULT_COLUMNS);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;

    if (!container) {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      setColumns(
        Math.max(2, Math.floor(entry.contentRect.width / MIN_TILE_WIDTH)),
      );
    });

    observer.observe(container);

    return () => observer.disconnect();
  }, []);

  const rows = useMemo(
    () =>
      Array.from(
        {
          length: Math.ceil(pieces.length / columns),
        },
        (_, row) => pieces.slice(row * columns, (row + 1) * columns),
      ),
    [
      pieces,
      columns,
    ],
  );

  return (
    <div ref={containerRef} className="min-h-0 flex-1">
      <VList className="pb-2">
        {rows.map((row) => (
          <div
            key={row[0].id}
            className="grid gap-1 px-2 pb-1"
            style={{
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            }}
          >
            {row.map((piece) => (
              <div key={piece.id} className="min-w-0">
                {children(piece)}
              </div>
            ))}
          </div>
        ))}
      </VList>
    </div>
  );
}
