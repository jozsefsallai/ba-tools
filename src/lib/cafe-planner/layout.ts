import { areIntersecting } from "@/lib/cafe-planner/relief";
import type {
  CafeFurnitureSet,
  CafePiece,
  CafePlacement,
  CafePreset,
  CafeSurface,
} from "@/lib/game-data/contract";

export const FLOOR_SIZE = 20;
export const WALL_HEIGHT = 7;
export const MAX_LAYOUT_STUDENTS = 7;
export const MAX_LAYOUT_PIECES = 600;

const QUARTER_TURN = 90;
const FULL_TURN = 360;

const WALLS: CafeSurface[] = [
  "left",
  "right",
];

export type PlacedPiece = CafePlacement & {
  /** Tells pieces of the same kind apart; not saved. */
  key: string;
};

export type CafeRoom = Pick<CafePreset, "floor" | "wallpaper" | "background">;

export type RoomKind = keyof CafeRoom;

export type CafeLayout = {
  room: CafeRoom;
  pieces: PlacedPiece[];
  /** Piece ids. Like in the game, it's for all of a piece's copies. */
  disabledInteractions: number[];
};

export type PieceIndex = Map<number, CafePiece>;

export type Spot = Pick<CafePlacement, "surface" | "x" | "y" | "rotation">;

type CellSize = {
  width: number;
  depth: number;
};

type CellRect = CellSize & {
  x: number;
  y: number;
};

export type PlacedArea = CellRect & Pick<Spot, "surface" | "rotation">;

type LayoutComfort = {
  total: number;
  limit: number;
  sets: {
    set: CafeFurnitureSet;
    count: number;
    comfort: number;
  }[];
};

export function toGameIds(values: unknown[]) {
  const ids = values.filter(
    (id): id is number => Number.isSafeInteger(id) && Number(id) > 0,
  );

  return [
    ...new Set(ids),
  ];
}

export function toLayoutStudentIds(values: unknown[]) {
  return toGameIds(values).slice(0, MAX_LAYOUT_STUDENTS);
}

export function createKey() {
  return crypto.randomUUID();
}

export function isRoomKind(kind: CafePiece["kind"]): kind is RoomKind {
  return kind === "floor" || kind === "wallpaper" || kind === "background";
}

export function placedSize(
  piece: CafePiece,
  { rotation }: Pick<Spot, "rotation">,
): CellSize {
  const turned = rotation % (2 * QUARTER_TURN) !== 0;

  return {
    width: turned ? piece.depth : piece.width,
    depth: turned ? piece.width : piece.depth,
  };
}

export function surfaceSize(surface: CafeSurface): CellSize {
  return {
    width: FLOOR_SIZE,
    depth: surface === "floor" ? FLOOR_SIZE : WALL_HEIGHT,
  };
}

export function surfacesOf(piece: CafePiece): CafeSurface[] {
  return piece.kind === "wall"
    ? WALLS
    : [
        "floor",
      ];
}

function overlaps(a: CellRect, b: CellRect) {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.depth &&
    b.y < a.y + a.depth
  );
}

/** Whether two pieces need separate cells: furniture may stand on rugs, unless it lies on the floor itself. */
function canCollide(a: CafePiece, b: CafePiece) {
  if (a.kind === b.kind) {
    return true;
  }

  return a.kind === "rug" ? b.blocksRugs : a.blocksRugs;
}

export function placedRect(piece: CafePiece, spot: Spot): CellRect {
  return {
    x: spot.x,
    y: spot.y,
    ...placedSize(piece, spot),
  };
}

function placedArea(piece: CafePiece, spot: Spot): PlacedArea {
  return {
    surface: spot.surface,
    rotation: spot.rotation,
    ...placedRect(piece, spot),
  };
}

export function isClipping(
  piece: CafePiece,
  spot: Spot,
  otherPiece: CafePiece,
  otherSpot: Spot,
) {
  return (
    spot.surface !== otherSpot.surface &&
    areIntersecting(
      piece,
      placedArea(piece, spot),
      otherPiece,
      placedArea(otherPiece, otherSpot),
    )
  );
}

function isInsideRoom(piece: CafePiece, spot: Spot) {
  const rect = placedRect(piece, spot);
  const { width, depth } = surfaceSize(spot.surface);

  return (
    rect.x >= 0 &&
    rect.y >= 0 &&
    rect.x + rect.width <= width &&
    rect.y + rect.depth <= depth
  );
}

export function clampSpot(piece: CafePiece, spot: Spot): Spot {
  const size = placedSize(piece, spot);
  const { width, depth } = surfaceSize(spot.surface);

  return {
    ...spot,
    x: Math.max(0, Math.min(width - size.width, spot.x)),
    y: Math.max(0, Math.min(depth - size.depth, spot.y)),
  };
}

export function canPlace(
  pieces: PlacedPiece[],
  index: PieceIndex,
  piece: CafePiece,
  spot: Spot,
  ignoredKey?: string,
) {
  if (!isInsideRoom(piece, spot)) {
    return false;
  }

  const rect = placedRect(piece, spot);

  return !pieces.some((other) => {
    const otherPiece = index.get(other.pieceId);

    if (other.key === ignoredKey || !otherPiece) {
      return false;
    }

    if (other.surface !== spot.surface) {
      return isClipping(piece, spot, otherPiece, other);
    }

    return (
      canCollide(piece, otherPiece) &&
      overlaps(rect, placedRect(otherPiece, other))
    );
  });
}

export function rotateSpot(
  piece: CafePiece,
  spot: Spot,
  quarterTurns = 1,
): Spot {
  if (spot.surface !== "floor") {
    return spot;
  }

  const before = placedSize(piece, spot);

  const rotated = {
    ...spot,
    rotation: (spot.rotation + quarterTurns * QUARTER_TURN) % FULL_TURN,
  };

  const after = placedSize(piece, rotated);

  // Half cells are cut off towards 0, so that the next turn takes the same step back.
  // Always rounding down moves the piece a bit further with every turn.
  return clampSpot(piece, {
    ...rotated,
    x: spot.x + Math.trunc((before.width - after.width) / 2),
    y: spot.y + Math.trunc((before.depth - after.depth) / 2),
  });
}

/** Moves a spot the way the arrow keys point in the default view, with the corner at the top. */
export function nudgeSpot(
  piece: CafePiece,
  spot: Spot,
  right: number,
  up: number,
): Spot {
  const { surface, x, y } = spot;

  const moved: Record<CafeSurface, Pick<Spot, "x" | "y">> = {
    floor: {
      x: x - up,
      y: y + right,
    },
    left: {
      x: x - right,
      y: y + up,
    },
    right: {
      x: x + right,
      y: y + up,
    },
  };

  return clampSpot(piece, {
    ...spot,
    ...moved[surface],
  });
}

function distance(rect: CellRect, target: Pick<CellRect, "x" | "y">) {
  return Math.hypot(
    rect.x + rect.width / 2 - target.x,
    rect.y + rect.depth / 2 - target.y,
  );
}

/** The free spot closest to `near` (the middle of the surface by default), or null when the piece doesn't fit. */
export function findFreeSpot(
  pieces: PlacedPiece[],
  index: PieceIndex,
  piece: CafePiece,
  near?: Partial<Spot>,
): Spot | null {
  const rotations =
    piece.kind === "wall" || piece.width === piece.depth
      ? [
          near?.rotation ?? 0,
        ]
      : [
          near?.rotation ?? 0,
          ((near?.rotation ?? 0) + QUARTER_TURN) % FULL_TURN,
        ];

  const surfaces = surfacesOf(piece).toSorted(
    (a, b) => Number(b === near?.surface) - Number(a === near?.surface),
  );

  for (const rotation of rotations) {
    for (const surface of surfaces) {
      const bounds = surfaceSize(surface);

      const size = placedSize(piece, {
        rotation,
      });

      const target =
        near?.x !== undefined && near.y !== undefined
          ? {
              x: near.x + size.width / 2,
              y: near.y + size.depth / 2,
            }
          : {
              x: bounds.width / 2,
              y: bounds.depth / 2,
            };

      const spots: Spot[] = [];

      for (let y = 0; y + size.depth <= bounds.depth; y++) {
        for (let x = 0; x + size.width <= bounds.width; x++) {
          spots.push({
            surface,
            x,
            y,
            rotation,
          });
        }
      }

      const spot = spots
        .sort(
          (a, b) =>
            distance(placedRect(piece, a), target) -
            distance(placedRect(piece, b), target),
        )
        .find((candidate) => canPlace(pieces, index, piece, candidate));

      if (spot) {
        return spot;
      }
    }
  }

  return null;
}

export function layoutComfort(
  { pieces, room }: CafeLayout,
  index: PieceIndex,
  sets: CafeFurnitureSet[],
  limits: number[],
): LayoutComfort {
  const ids = [
    ...pieces.map((placed) => placed.pieceId),
    ...[
      room.floor,
      room.wallpaper,
      room.background,
    ].filter((id) => id !== null),
  ];

  const own = ids.reduce((sum, id) => sum + (index.get(id)?.comfort ?? 0), 0);
  const kinds = new Set(ids);

  const active = sets
    .map((set) => {
      const count = [
        ...kinds,
      ].filter((id) => index.get(id)?.setId === set.id).length;

      return {
        set,
        count,
        comfort: set.bonuses
          .filter((bonus) => count >= bonus.count)
          .reduce((sum, bonus) => sum + bonus.comfort, 0),
      };
    })
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count);

  return {
    total: own + active.reduce((sum, { comfort }) => sum + comfort, 0),
    limit: Math.max(0, ...limits),
    sets: active,
  };
}

export function presetLayout(preset: CafePreset): CafeLayout {
  return {
    room: {
      floor: preset.floor,
      wallpaper: preset.wallpaper,
      background: preset.background,
    },
    pieces: preset.placements.map((placement) => ({
      ...placement,
      key: createKey(),
    })),
    disabledInteractions: [],
  };
}
