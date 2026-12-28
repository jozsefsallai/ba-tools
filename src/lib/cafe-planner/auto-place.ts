import {
  type CafeLayout,
  createKey,
  FLOOR_SIZE,
  isClipping,
  layoutComfort,
  MAX_LAYOUT_PIECES,
  type PieceIndex,
  type PlacedPiece,
  placedRect,
  type Spot,
  surfaceSize,
  surfacesOf,
} from "@/lib/cafe-planner/layout";
import type {
  CafeCatalog,
  CafePiece,
  CafeSurface,
} from "@/lib/game-data/contract";

const FACING_LEFT_FRONT = 270;
const FACING_RIGHT_FRONT = 180;

// Pieces at least this tall go to the walls, where they don't hide others
const TALL = 4;

const FLOOR_CELLS = FLOOR_SIZE * FLOOR_SIZE;

export type PieceCopies = {
  pieceId: number;
  /** How many the room should have, with the ones that are already there. */
  copies: number;
};

export type AutoPlaceOptions = {
  picks: PieceCopies[];
  keepPlaced: boolean;
  fillComfort: boolean;
  globalOnly: boolean;
};

type PieceShortage = PieceCopies & {
  placed: number;
};

type AutoPlaceResult = {
  layout: CafeLayout;
  placedCount: number;
  shortages: PieceShortage[];
};

type Grid = Uint8Array;

/** Which cells of each surface are taken; rugs and furniture take separate layers. */
type Occupancy = {
  furniture: Grid;
  rugs: Grid;
  left: Grid;
  right: Grid;
};

type Candidate = {
  piece: CafePiece;
  /** Pieces with lower ranks matter more. */
  rank: number;
};

function layersOf(piece: CafePiece, surface: CafeSurface): (keyof Occupancy)[] {
  if (surface !== "floor") {
    return [
      surface,
    ];
  }

  if (piece.kind === "rug") {
    return [
      "rugs",
    ];
  }

  return piece.blocksRugs
    ? [
        "furniture",
        "rugs",
      ]
    : [
        "furniture",
      ];
}

function area(piece: CafePiece) {
  return piece.width * piece.depth;
}

class Room {
  readonly pieces: PlacedPiece[] = [];

  private readonly cells: Occupancy = {
    furniture: new Uint8Array(FLOOR_CELLS),
    rugs: new Uint8Array(FLOOR_CELLS),
    left: new Uint8Array(FLOOR_CELLS),
    right: new Uint8Array(FLOOR_CELLS),
  };

  constructor(
    placed: PlacedPiece[],
    private readonly index: PieceIndex,
  ) {
    for (const spot of placed) {
      const piece = index.get(spot.pieceId);

      if (piece) {
        this.add(piece, spot);
      } else {
        // A newer piece than this catalog has
        this.pieces.push(spot);
      }
    }
  }

  isFree(piece: CafePiece, spot: Spot, spacing: number) {
    const { x, y, width, depth } = placedRect(piece, spot);
    const bounds = surfaceSize(spot.surface);

    if (x + width > bounds.width || y + depth > bounds.depth) {
      return false;
    }

    const fromX = Math.max(0, x - spacing);
    const toX = Math.min(bounds.width, x + width + spacing);
    const fromY = Math.max(0, y - spacing);
    const toY = Math.min(bounds.depth, y + depth + spacing);

    return layersOf(piece, spot.surface).every((layer) => {
      const cells = this.cells[layer];

      for (let cellY = fromY; cellY < toY; cellY++) {
        for (let cellX = fromX; cellX < toX; cellX++) {
          if (cells[cellY * FLOOR_SIZE + cellX]) {
            return false;
          }
        }
      }

      return true;
    });
  }

  private isClippingAny(piece: CafePiece, spot: Spot) {
    return this.pieces.some((other) => {
      const otherPiece = this.index.get(other.pieceId);

      return (
        otherPiece !== undefined && isClipping(piece, spot, otherPiece, other)
      );
    });
  }

  add(piece: CafePiece, spot: Spot & Partial<PlacedPiece>) {
    const { x, y, width, depth } = placedRect(piece, spot);

    for (const layer of layersOf(piece, spot.surface)) {
      for (let cellY = y; cellY < y + depth; cellY++) {
        this.cells[layer].fill(
          1,
          cellY * FLOOR_SIZE + x,
          cellY * FLOOR_SIZE + x + width,
        );
      }
    }

    this.pieces.push({
      key: spot.key ?? createKey(),
      pieceId: piece.id,
      surface: spot.surface,
      x,
      y,
      rotation: spot.rotation,
    });
  }

  place(piece: CafePiece, spacing: number) {
    if (this.pieces.length >= MAX_LAYOUT_PIECES) {
      return false;
    }

    let best: Spot | null = null;
    let bestCost = Number.POSITIVE_INFINITY;

    for (const surface of surfacesOf(piece)) {
      const bounds = surfaceSize(surface);

      const rotations =
        surface === "floor"
          ? [
              FACING_RIGHT_FRONT,
              FACING_LEFT_FRONT,
            ]
          : [
              0,
            ];

      for (const rotation of rotations) {
        for (let y = 0; y < bounds.depth; y++) {
          for (let x = 0; x < bounds.width; x++) {
            const spot = {
              surface,
              x,
              y,
              rotation,
            };

            const cost = spotCost(piece, spot);

            if (
              cost < bestCost &&
              this.isFree(piece, spot, spacing) &&
              !this.isClippingAny(piece, spot)
            ) {
              best = spot;
              bestCost = cost;
            }
          }
        }
      }
    }

    if (!best) {
      return false;
    }

    this.add(piece, best);

    return true;
  }
}

/**
 * How unwelcome a spot is. Floor pieces fill the room from the corner towards the front, with
 * their backs to the closest wall; tall ones hug the walls. Wall pieces hang at eye level.
 */
function spotCost(piece: CafePiece, spot: Spot) {
  const { x, y, width, depth } = placedRect(piece, spot);

  if (spot.surface !== "floor") {
    const middle = y + depth / 2;

    return Math.abs(middle - 4) * 4 + x + (spot.surface === "right" ? 0.5 : 0);
  }

  const atLeftWall = y <= x;
  const facing = atLeftWall ? FACING_RIGHT_FRONT : FACING_LEFT_FRONT;
  const turnedAway = spot.rotation === facing ? 0 : 6;
  const fromWall = Math.min(x, y);
  const fromCorner = Math.max(x + width, y + depth);

  if (piece.height >= TALL) {
    return fromWall * 8 + fromCorner + turnedAway;
  }

  return fromCorner * 2 + fromWall + turnedAway;
}

function packed(
  base: PlacedPiece[],
  index: PieceIndex,
  candidates: Candidate[],
  spacing: number,
) {
  const room = new Room(base, index);

  const ordered = candidates.toSorted(
    (a, b) =>
      Number(b.piece.height >= TALL) - Number(a.piece.height >= TALL) ||
      area(b.piece) - area(a.piece) ||
      a.piece.id - b.piece.id,
  );

  const unplaced = ordered.filter(({ piece }) => !room.place(piece, spacing));

  return {
    room,
    unplaced,
  };
}

function countCopies(placed: PlacedPiece[]) {
  const counts = new Map<number, number>();

  for (const { pieceId } of placed) {
    counts.set(pieceId, (counts.get(pieceId) ?? 0) + 1);
  }

  return counts;
}

/** Every piece gets its first copy before any gets a second, and smaller ones go first. */
function missingCopies(
  picks: PieceCopies[],
  base: PlacedPiece[],
  index: PieceIndex,
) {
  const placed = countCopies(base);
  const rounds = Math.max(0, ...picks.map(({ copies }) => copies));

  const bySize = picks
    .flatMap(({ pieceId, copies }) => {
      const piece = index.get(pieceId);

      return piece
        ? {
            piece,
            copies,
          }
        : [];
    })
    .sort((a, b) => area(a.piece) - area(b.piece));

  const candidates: Candidate[] = [];

  for (let round = 1; round <= rounds; round++) {
    for (const { piece, copies } of bySize) {
      if (round <= copies && round > (placed.get(piece.id) ?? 0)) {
        candidates.push({
          piece,
          rank: candidates.length,
        });
      }
    }
  }

  return candidates;
}

/** When they don't all fit, those that matter least are left out bit by bit until the rest do. */
function placeCandidates(
  base: PlacedPiece[],
  index: PieceIndex,
  candidates: Candidate[],
) {
  const taken = base.reduce((sum, { pieceId }) => {
    const piece = index.get(pieceId);

    return sum + (piece?.kind === "furniture" ? area(piece) : 0);
  }, 0);

  let free = FLOOR_CELLS - taken;

  let chosen = candidates.filter(({ piece }) => {
    if (piece.kind !== "furniture") {
      return true;
    }

    if (area(piece) > free) {
      return false;
    }

    free -= area(piece);

    return true;
  });

  let result = packed(base, index, chosen, 1);

  while (result.unplaced.length > 0) {
    const { room, unplaced } = packed(base, index, chosen, 0);

    // Only pieces of the same kind compete for space
    const expendable = chosen.filter(({ piece, rank }) =>
      unplaced.some(
        (lost) => lost.piece.kind === piece.kind && lost.rank < rank,
      ),
    );

    if (expendable.length === 0) {
      result = {
        room,
        unplaced,
      };

      break;
    }

    const dropped = new Set(
      expendable.slice(-Math.ceil(expendable.length / 10)),
    );

    chosen = chosen.filter((candidate) => !dropped.has(candidate));
    result = packed(base, index, chosen, 1);
  }

  const { room, unplaced } = result;
  const lost = new Set(unplaced);
  const placed = new Set(chosen.filter((candidate) => !lost.has(candidate)));

  // Some of what was left out may still fit in the gaps
  for (const candidate of candidates) {
    if (!placed.has(candidate)) {
      room.place(candidate.piece, 0);
    }
  }

  return room;
}

function comfortValue(piece: CafePiece) {
  // Walls and rugs don't take space from furniture
  return piece.kind === "furniture"
    ? piece.comfort / area(piece)
    : piece.comfort * 10;
}

function fillWithComfort(
  layout: CafeLayout,
  index: PieceIndex,
  catalog: CafeCatalog,
  available: CafePiece[],
) {
  const placed = new Set(layout.pieces.map(({ pieceId }) => pieceId));
  const room = new Room(layout.pieces, index);

  const candidates = available
    .filter((piece) => !placed.has(piece.id) && piece.comfort > 0)
    .sort((a, b) => comfortValue(b) - comfortValue(a));

  for (const piece of candidates) {
    const { total, limit } = layoutComfort(
      {
        ...layout,
        pieces: room.pieces,
      },
      index,
      catalog.sets,
      catalog.comfortLimits,
    );

    if (total >= limit) {
      break;
    }

    room.place(piece, piece.kind === "wall" ? 0 : 1);
  }

  return room.pieces;
}

export function autoPlace(
  layout: CafeLayout,
  catalog: CafeCatalog,
  index: PieceIndex,
  options: AutoPlaceOptions,
): AutoPlaceResult {
  const base = options.keepPlaced ? layout.pieces : [];
  const baseKeys = new Set(base.map(({ key }) => key));

  const room = placeCandidates(
    base,
    index,
    missingCopies(options.picks, base, index),
  );

  let pieces = room.pieces;

  if (options.fillComfort) {
    const available = catalog.pieces.filter(
      (piece) =>
        (piece.kind === "furniture" ||
          piece.kind === "rug" ||
          piece.kind === "wall") &&
        (!options.globalOnly || piece.isReleasedGlobal),
    );

    pieces = fillWithComfort(
      {
        ...layout,
        pieces,
      },
      index,
      catalog,
      available,
    );
  }

  const counts = countCopies(pieces);

  return {
    layout: {
      ...layout,
      pieces,
    },
    placedCount: pieces.filter(({ key }) => !baseKeys.has(key)).length,
    shortages: options.picks
      .map((pick) => ({
        ...pick,
        placed: counts.get(pick.pieceId) ?? 0,
      }))
      .filter(({ copies, placed }) => placed < copies),
  };
}
