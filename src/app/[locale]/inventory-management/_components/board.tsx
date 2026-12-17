"use client";

import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  type CSSProperties,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  type BoardState,
  type CellCoords,
  canPlace,
  cellKey,
  coversCell,
  type ItemIndex,
  type PlacedItem,
  placedItemAt,
} from "@/app/[locale]/inventory-management/_lib/board";
import { cn } from "@/lib/utils";
import type { InventoryManagementResult } from "@/workers/types";

// Chances within this of the highest still count as the best cell, so float
// rounding doesn't drop cells that tie.
const BEST_TOLERANCE = 1e-9;

export type Probabilities = NonNullable<InventoryManagementResult["result"]>;

export type HeldItem = {
  item: ItemIndex;
  rotated: boolean;
};

type Stroke = {
  open: boolean;
  cells: CellCoords[];
};

type BoardProps = {
  board: BoardState;
  probabilities?: Probabilities;
  shownItems: ItemIndex[];
  itemNames: string[];
  held: HeldItem | null;
  onPlace: (placed: PlacedItem) => void;
  onRemove: (placed: PlacedItem) => void;
  onSetCellsEmpty: (cells: CellCoords[], open: boolean) => void;
  onRotate: () => void;
};

type BoardCellProps = {
  x: number;
  y: number;
  empty: boolean;
  chance: number | undefined;
  isBest: boolean;
  onKeyActivate: () => void;
};

type PlacedItemButtonProps = {
  placed: PlacedItem;
  name: string;
  disabled: boolean;
  onRemove: () => void;
};

export function heldSize(board: BoardState, held: HeldItem) {
  const item = board.items[held.item];

  return held.rotated
    ? {
        width: item.height,
        height: item.width,
      }
    : {
        width: item.width,
        height: item.height,
      };
}

function cellStyle(x: number, y: number, chance: number | undefined) {
  const position: CSSProperties = {
    gridColumn: x + 1,
    gridRow: y + 1,
  };

  if (chance === undefined) {
    return position;
  }

  return {
    ...position,
    backgroundColor: `color-mix(in oklch, var(--heat-low), var(--heat-high) ${Math.round(chance * 100)}%)`,
    color: chance >= 0.5 ? "var(--heat-ink-strong)" : "var(--heat-ink)",
  };
}

function BoardCell({
  x,
  y,
  empty,
  chance,
  isBest,
  onKeyActivate,
}: BoardCellProps) {
  const t = useTranslations();

  const percent =
    chance === undefined ? undefined : `${(chance * 100).toFixed(1)}%`;

  return (
    <button
      type="button"
      aria-label={
        empty
          ? t("tools.inventoryManagement.board.emptyCellLabel", {
              x: x + 1,
              y: y + 1,
            })
          : t("tools.inventoryManagement.board.cellLabel", {
              x: x + 1,
              y: y + 1,
              chance: percent ?? "?",
            })
      }
      aria-pressed={empty}
      onClick={(event) => {
        // Only keyboard presses: pointers are handled by the board.
        if (event.detail === 0) {
          onKeyActivate();
        }
      }}
      className={cn(
        "relative flex aspect-square min-w-0 items-center justify-center rounded-[3px] font-medium md:rounded-[5px] outline-none select-none",
        "text-[10px] md:text-base max-md:tabular-nums",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
        empty &&
          "bg-background text-muted-foreground/50 shadow-[inset_0_1px_3px_rgb(0_0_0/0.18)] dark:shadow-[inset_0_1px_3px_rgb(0_0_0/0.45)]",
        !empty &&
          chance === undefined &&
          "border border-border bg-card text-muted-foreground",
        isBest &&
          "z-[1] ring-2 ring-foreground ring-offset-muted md:ring-offset-2",
      )}
      style={cellStyle(x, y, chance)}
    >
      {empty ? (
        <XIcon className="size-3 md:size-4" aria-hidden="true" />
      ) : (
        chance !== undefined && chance > 0 && percent
      )}
    </button>
  );
}

function PlacedItemButton({
  placed,
  name,
  disabled,
  onRemove,
}: PlacedItemButtonProps) {
  const t = useTranslations();

  const label = t("tools.inventoryManagement.board.removeItem", {
    name,
  });

  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={onRemove}
      className={cn(
        "bg-linear-to-b from-white/15 to-transparent to-45% motion-safe:animate-in motion-safe:fade-in-60 motion-safe:zoom-in-105 motion-safe:duration-150",
        "group relative flex items-center justify-center rounded-md text-white shadow-sm outline-none",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-muted",
        "disabled:pointer-events-none",
      )}
      style={{
        backgroundColor: `var(--item-${placed.item})`,
        gridColumn: `${placed.x + 1} / span ${placed.width}`,
        gridRow: `${placed.y + 1} / span ${placed.height}`,
      }}
    >
      <span
        className={cn(
          "line-clamp-3 px-1 text-center text-[10px] font-semibold leading-tight break-words md:text-sm",
          placed.height > placed.width && "[writing-mode:vertical-rl]",
        )}
      >
        {name}
      </span>

      <span className="absolute inset-0 hidden items-center justify-center rounded-md bg-black/45 group-hover:flex">
        <XIcon className="size-5" aria-hidden="true" />
      </span>
    </button>
  );
}

export function Board({
  board,
  probabilities,
  shownItems,
  itemNames,
  held,
  onPlace,
  onRemove,
  onSetCellsEmpty,
  onRotate,
}: BoardProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const strokeRef = useRef<Stroke | null>(null);
  const hoveredCellRef = useRef<CellCoords | null>(null);

  const [ghostCell, setGhostCell] = useState<CellCoords | null>(null);
  const [stroke, setStroke] = useState<Stroke | null>(null);

  const size = held ? heldSize(board, held) : null;

  useEffect(() => {
    if (held) {
      setGhostCell((current) => current ?? hoveredCellRef.current);
      return;
    }

    setGhostCell(null);
  }, [
    held,
  ]);

  const emptyKeys = new Set(
    board.emptyCells.map((cell) => cellKey(cell.x, cell.y)),
  );

  const strokeKeys = new Set(
    stroke?.cells.map((cell) => cellKey(cell.x, cell.y)) ?? [],
  );

  function isEmptyShown(x: number, y: number) {
    if (strokeKeys.has(cellKey(x, y))) {
      return stroke?.open ?? false;
    }

    return emptyKeys.has(cellKey(x, y));
  }

  function chance(x: number, y: number) {
    const cell = probabilities?.[y]?.[x];

    if (!cell) {
      return undefined;
    }

    return shownItems.reduce<number>(
      (sum, item) => sum + cell.itemTypes[item],
      0,
    );
  }

  function cellFromPointer(event: PointerEvent): CellCoords | null {
    const rect = gridRef.current?.getBoundingClientRect();

    if (!rect) {
      return null;
    }

    const x = Math.floor(
      ((event.clientX - rect.left) / rect.width) * BOARD_WIDTH,
    );

    const y = Math.floor(
      ((event.clientY - rect.top) / rect.height) * BOARD_HEIGHT,
    );

    if (x < 0 || y < 0 || x >= BOARD_WIDTH || y >= BOARD_HEIGHT) {
      return null;
    }

    return {
      x,
      y,
    };
  }

  function anchorAround(cell: CellCoords | null): CellCoords | null {
    if (!size || !cell) {
      return null;
    }

    return {
      x: Math.min(
        Math.max(cell.x - Math.floor((size.width - 1) / 2), 0),
        BOARD_WIDTH - size.width,
      ),
      y: Math.min(
        Math.max(cell.y - Math.floor((size.height - 1) / 2), 0),
        BOARD_HEIGHT - size.height,
      ),
    };
  }

  function candidateAt(anchor: CellCoords | null): PlacedItem | null {
    if (!held || !size || !anchor) {
      return null;
    }

    return {
      item: held.item,
      x: anchor.x,
      y: anchor.y,
      width: size.width,
      height: size.height,
    };
  }

  function tryPlace(anchor: CellCoords | null) {
    const candidate = candidateAt(anchor);

    if (candidate && canPlace(board, candidate)) {
      onPlace(candidate);
    }
  }

  function extendStroke(cell: CellCoords) {
    const current = strokeRef.current;

    if (!current || placedItemAt(board, cell.x, cell.y)) {
      return;
    }

    if (
      current.cells.some((other) => other.x === cell.x && other.y === cell.y)
    ) {
      return;
    }

    const next = {
      ...current,
      cells: [
        ...current.cells,
        cell,
      ],
    };

    strokeRef.current = next;
    setStroke(next);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) {
      return;
    }

    const cell = cellFromPointer(event);

    if (!cell) {
      return;
    }

    if (event.pointerType === "mouse") {
      hoveredCellRef.current = cell;
    }

    if (held) {
      if (event.pointerType === "mouse") {
        return;
      }

      // Touch has no hover: the first tap shows where the item would go, and a
      // tap inside that outline places it.
      const candidate = candidateAt(anchorAround(ghostCell));

      if (candidate && coversCell(candidate, cell.x, cell.y)) {
        tryPlace(anchorAround(ghostCell));
      } else {
        setGhostCell(cell);
      }

      return;
    }

    if (placedItemAt(board, cell.x, cell.y)) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);

    const next = {
      open: !emptyKeys.has(cellKey(cell.x, cell.y)),
      cells: [
        cell,
      ],
    };

    strokeRef.current = next;
    setStroke(next);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const cell = cellFromPointer(event);

    if (event.pointerType === "mouse") {
      hoveredCellRef.current = cell;
    }

    if (held) {
      if (event.pointerType === "mouse") {
        setGhostCell(cell);
      }

      return;
    }

    if (cell) {
      extendStroke(cell);
    }
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (held && event.pointerType === "mouse" && event.button === 0) {
      const cell = cellFromPointer(event);

      if (cell) {
        tryPlace(anchorAround(cell));
      }

      return;
    }

    const finished = strokeRef.current;

    strokeRef.current = null;
    setStroke(null);

    if (finished && finished.cells.length > 0) {
      onSetCellsEmpty(finished.cells, finished.open);
    }
  }

  function handlePointerCancel() {
    strokeRef.current = null;
    setStroke(null);
  }

  function handlePointerLeave(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") {
      return;
    }

    hoveredCellRef.current = null;

    if (held) {
      setGhostCell(null);
    }
  }

  function handleCellKeyActivate(x: number, y: number) {
    if (held) {
      tryPlace(
        anchorAround({
          x,
          y,
        }),
      );

      return;
    }

    onSetCellsEmpty(
      [
        {
          x,
          y,
        },
      ],
      !emptyKeys.has(cellKey(x, y)),
    );
  }

  const ghost = candidateAt(anchorAround(ghostCell));
  const ghostValid = ghost ? canPlace(board, ghost) : false;

  let best = 0;

  for (let y = 0; y < BOARD_HEIGHT; y++) {
    for (let x = 0; x < BOARD_WIDTH; x++) {
      if (!isEmptyShown(x, y) && !placedItemAt(board, x, y)) {
        best = Math.max(best, chance(x, y) ?? 0);
      }
    }
  }

  const cells = [];

  for (let y = 0; y < BOARD_HEIGHT; y++) {
    for (let x = 0; x < BOARD_WIDTH; x++) {
      if (placedItemAt(board, x, y)) {
        continue;
      }

      const empty = isEmptyShown(x, y);
      const value = empty ? undefined : chance(x, y);

      cells.push(
        <BoardCell
          key={cellKey(x, y)}
          x={x}
          y={y}
          empty={empty}
          chance={value}
          isBest={
            value !== undefined && best > 0 && value >= best - BEST_TOLERANCE
          }
          onKeyActivate={() => handleCellKeyActivate(x, y)}
        />,
      );
    }
  }

  return (
    <div
      className={cn(
        "w-full max-w-[40rem] touch-none rounded-lg border bg-muted p-1.5",
        "max-md:mx-[calc(50%_-_50vw)] max-md:w-screen max-md:max-w-none max-md:rounded-none max-md:border-x-0 max-md:p-0.5",
      )}
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: pointers are handled for the whole board, so strokes can cross cells; each cell is also a button for keyboards. */}
      <div
        ref={gridRef}
        className={cn(
          "grid grid-cols-9 grid-rows-5 gap-0.5 md:gap-1",
          held && "cursor-crosshair",
        )}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={handlePointerLeave}
        onContextMenu={(event) => {
          event.preventDefault();

          if (held) {
            onRotate();
          }
        }}
      >
        {cells}

        {board.placedItems.map((placed) => (
          <PlacedItemButton
            key={`${placed.item}-${placed.x}-${placed.y}`}
            placed={placed}
            name={itemNames[placed.item]}
            disabled={held !== null}
            onRemove={() => onRemove(placed)}
          />
        ))}

        {ghost && (
          <div
            aria-hidden="true"
            className="pointer-events-none z-[2] rounded-md border-2 border-dashed"
            style={{
              gridColumn: `${ghost.x + 1} / span ${ghost.width}`,
              gridRow: `${ghost.y + 1} / span ${ghost.height}`,
              borderColor: ghostValid
                ? `var(--item-${ghost.item})`
                : "var(--invalid)",
              backgroundColor: ghostValid
                ? `color-mix(in oklch, var(--item-${ghost.item}) 35%, transparent)`
                : "color-mix(in oklch, var(--invalid) 20%, transparent)",
            }}
          />
        )}
      </div>
    </div>
  );
}
