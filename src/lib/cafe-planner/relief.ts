import type { PlacedArea } from "@/lib/cafe-planner/layout";
import type { CafePiece, CafeSurface } from "@/lib/game-data/contract";

const LEVELS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

const STEPS_PER_CELL = 4;
const LEVELS_PER_STEP = 2;

/** In levels. Hides the rounding, and lets furniture stand against posters and other flat pieces. */
const TOLERANCE = 1;

const AXES: Record<
  CafeSurface,
  [
    x: Axis,
    y: Axis,
  ]
> = {
  floor: [
    "alongLeft",
    "alongRight",
  ],
  left: [
    "alongLeft",
    "up",
  ],
  right: [
    "alongRight",
    "up",
  ],
};

type Axis = "alongLeft" | "alongRight" | "up";

type Relief = {
  levels: Uint8Array;
  highest: number;
};

type Range = {
  from: number;
  to: number;
};

/** A placed piece seen along the direction it shares with a piece on another surface. */
type Profile = {
  shared: Range;
  /** The direction the other piece stands out in. */
  other: Range;
  highest: number;
  levelAt: (shared: number, other: number) => number;
};

const reliefs = new WeakMap<CafePiece, Relief>();

/**
 * Gives whole cells their highest level, so that furniture can't be squeezed behind or under
 * something by the few centimeters its model leaves free.
 */
function fillCells(levels: Uint8Array, width: number) {
  const columns = width * STEPS_PER_CELL;
  const cells = new Uint8Array(levels.length / STEPS_PER_CELL ** 2);

  function cellOf(at: number) {
    const column = Math.floor((at % columns) / STEPS_PER_CELL);
    const row = Math.floor(at / columns / STEPS_PER_CELL);

    return row * width + column;
  }

  levels.forEach((level, at) => {
    cells[cellOf(at)] = Math.max(cells[cellOf(at)], level);
  });

  return levels.map((_, at) => cells[cellOf(at)]);
}

function reliefOf(piece: CafePiece): Relief | null {
  if (!piece.relief) {
    return null;
  }

  const known = reliefs.get(piece);

  if (known) {
    return known;
  }

  const measured = Uint8Array.from(piece.relief, (digit) =>
    LEVELS.indexOf(digit),
  );

  const levels =
    piece.kind === "furniture" ? fillCells(measured, piece.width) : measured;

  const relief = {
    levels,
    highest: Math.max(...levels),
  };

  reliefs.set(piece, relief);

  return relief;
}

function levelAt(
  piece: CafePiece,
  { levels }: Relief,
  { surface, rotation }: PlacedArea,
  x: number,
  y: number,
) {
  const lastColumn = piece.width * STEPS_PER_CELL - 1;
  const lastRow = piece.depth * STEPS_PER_CELL - 1;

  function level(column: number, row: number) {
    return levels[row * (lastColumn + 1) + column];
  }

  // The left wall is the right one mirrored, since both start at the corner
  if (surface === "left") {
    return level(lastColumn - x, y);
  }

  switch (rotation) {
    case 90:
      return level(lastColumn - y, x);
    case 180:
      return level(lastColumn - x, lastRow - y);
    case 270:
      return level(y, lastRow - x);
    default:
      return level(x, y);
  }
}

function profileOf(
  piece: CafePiece,
  area: PlacedArea,
  shared: Axis,
): Profile | null {
  const relief = reliefOf(piece);

  if (!relief) {
    return null;
  }

  const x = {
    from: area.x * STEPS_PER_CELL,
    to: (area.x + area.width) * STEPS_PER_CELL,
  };

  const y = {
    from: area.y * STEPS_PER_CELL,
    to: (area.y + area.depth) * STEPS_PER_CELL,
  };

  const { highest } = relief;

  if (AXES[area.surface][0] === shared) {
    return {
      shared: x,
      other: y,
      highest,
      levelAt: (along, across) =>
        levelAt(piece, relief, area, along - x.from, across - y.from),
    };
  }

  return {
    shared: y,
    other: x,
    highest,
    levelAt: (along, across) =>
      levelAt(piece, relief, area, across - x.from, along - y.from),
  };
}

/** Whether something standing out to `level` reaches past the start of a step. */
function reaches(level: number, step: number) {
  return level - step * LEVELS_PER_STEP > TOLERANCE;
}

export function areIntersecting(
  pieceA: CafePiece,
  areaA: PlacedArea,
  pieceB: CafePiece,
  areaB: PlacedArea,
) {
  const shared = AXES[areaA.surface].find((axis) =>
    AXES[areaB.surface].includes(axis),
  );

  if (!shared) {
    return false;
  }

  const a = profileOf(pieceA, areaA, shared);
  const b = profileOf(pieceB, areaB, shared);

  if (!a || !b) {
    return false;
  }

  const from = Math.max(a.shared.from, b.shared.from);
  const to = Math.min(a.shared.to, b.shared.to);

  for (
    let acrossA = a.other.from;
    acrossA < a.other.to && reaches(b.highest, acrossA);
    acrossA++
  ) {
    for (let along = from; along < to; along++) {
      const levelA = a.levelAt(along, acrossA);

      for (
        let acrossB = b.other.from;
        acrossB < b.other.to && reaches(levelA, acrossB);
        acrossB++
      ) {
        if (reaches(b.levelAt(along, acrossB), acrossA)) {
          return true;
        }
      }
    }
  }

  return false;
}
