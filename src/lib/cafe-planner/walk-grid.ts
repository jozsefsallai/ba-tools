import {
  FLOOR_SIZE,
  type PieceIndex,
  type PlacedPiece,
  placedRect,
  type Spot,
} from "@/lib/cafe-planner/layout";

const DIAGONAL = Math.SQRT2;

const DIRECTIONS: Cell[] = [
  -1,
  0,
  1,
].flatMap((x) =>
  [
    -1,
    0,
    1,
  ]
    .filter((y) => x !== 0 || y !== 0)
    .map((y) => ({
      x,
      y,
    })),
);

export type Cell = Pick<Spot, "x" | "y">;

function idOf({ x, y }: Cell) {
  return y * FLOOR_SIZE + x;
}

function cellOf(id: number): Cell {
  return {
    x: id % FLOOR_SIZE,
    y: Math.floor(id / FLOOR_SIZE),
  };
}

function isInside({ x, y }: Cell) {
  return x >= 0 && y >= 0 && x < FLOOR_SIZE && y < FLOOR_SIZE;
}

export class WalkGrid {
  readonly solid: Cell[];

  private readonly blocked = new Set<number>();
  private readonly taken = new Map<number, object>();

  constructor(pieces: PlacedPiece[], index: PieceIndex) {
    for (const placed of pieces) {
      const piece = index.get(placed.pieceId);

      if (!piece || placed.surface !== "floor" || piece.kind === "rug") {
        continue;
      }

      const rect = placedRect(piece, placed);

      for (let x = rect.x; x < rect.x + rect.width; x++) {
        for (let y = rect.y; y < rect.y + rect.depth; y++) {
          const cell = {
            x,
            y,
          };

          if (isInside(cell)) {
            this.blocked.add(idOf(cell));
          }
        }
      }
    }

    this.solid = [
      ...this.blocked,
    ].map(cellOf);
  }

  isFree(cell: Cell, who?: object) {
    const id = idOf(cell);
    const owner = this.taken.get(id);

    return (
      isInside(cell) &&
      !this.blocked.has(id) &&
      (owner === undefined || owner === who)
    );
  }

  take(cell: Cell, who: object) {
    if (isInside(cell)) {
      this.taken.set(idOf(cell), who);
    }
  }

  leave(who: object) {
    for (const [id, owner] of this.taken) {
      if (owner === who) {
        this.taken.delete(id);
      }
    }
  }

  closest(to: Cell, who?: object): Cell | null {
    let closest: Cell | null = null;
    let shortest = Number.POSITIVE_INFINITY;

    for (let id = 0; id < FLOOR_SIZE * FLOOR_SIZE; id++) {
      const cell = cellOf(id);
      const distance = Math.hypot(cell.x - to.x, cell.y - to.y);

      if (distance < shortest && this.isFree(cell, who)) {
        closest = cell;
        shortest = distance;
      }
    }

    return closest;
  }

  areaAround(start: Cell, who?: object): Cell[] {
    const seen = new Set([
      idOf(start),
    ]);

    const area = [
      start,
    ];

    for (const cell of area) {
      for (const { cell: next } of this.neighbors(cell, who)) {
        if (!seen.has(idOf(next))) {
          seen.add(idOf(next));
          area.push(next);
        }
      }
    }

    return area;
  }

  largestArea(who?: object): Cell[] {
    const seen = new Set<number>();
    let largest: Cell[] = [];

    for (let id = 0; id < FLOOR_SIZE * FLOOR_SIZE; id++) {
      if (seen.has(id) || !this.isFree(cellOf(id), who)) {
        continue;
      }

      const area = this.areaAround(cellOf(id), who);

      for (const cell of area) {
        seen.add(idOf(cell));
      }

      if (area.length > largest.length) {
        largest = area;
      }
    }

    return largest;
  }

  /** The path leaves out the starting cell. */
  path(from: Cell, to: Cell, who: object): Cell[] | null {
    const target = idOf(to);

    const costs = new Map([
      [
        idOf(from),
        0,
      ],
    ]);

    const previous = new Map<number, Cell>();

    const open = [
      from,
    ];

    while (open.length > 0) {
      const at = takeCheapest(open, costs);

      if (idOf(at) === target) {
        return trace(previous, at);
      }

      const cost = costs.get(idOf(at)) ?? 0;

      for (const { cell, distance } of this.neighbors(at, who)) {
        const id = idOf(cell);
        const total = cost + distance;

        if (total < (costs.get(id) ?? Number.POSITIVE_INFINITY)) {
          costs.set(id, total);
          previous.set(id, at);
          open.push(cell);
        }
      }
    }

    return null;
  }

  /** Diagonal steps need both corners, so that nobody walks through someone else. */
  canStep(from: Cell, to: Cell, who?: object) {
    return (
      this.isFree(to, who) &&
      this.isFree(
        {
          x: to.x,
          y: from.y,
        },
        who,
      ) &&
      this.isFree(
        {
          x: from.x,
          y: to.y,
        },
        who,
      )
    );
  }

  private neighbors(from: Cell, who?: object) {
    return DIRECTIONS.map(({ x, y }) => ({
      cell: {
        x: from.x + x,
        y: from.y + y,
      },
      distance: x !== 0 && y !== 0 ? DIAGONAL : 1,
    })).filter(({ cell }) => this.canStep(from, cell, who));
  }
}

function takeCheapest(open: Cell[], costs: Map<number, number>) {
  let best = 0;

  open.forEach((cell, index) => {
    const cost = costs.get(idOf(cell)) ?? 0;

    if (cost < (costs.get(idOf(open[best])) ?? 0)) {
      best = index;
    }
  });

  return open.splice(best, 1)[0];
}

function trace(previous: Map<number, Cell>, end: Cell) {
  const path: Cell[] = [];

  for (
    let cell: Cell | undefined = end;
    cell && previous.has(idOf(cell));
    cell = previous.get(idOf(cell))
  ) {
    path.unshift(cell);
  }

  return path;
}
