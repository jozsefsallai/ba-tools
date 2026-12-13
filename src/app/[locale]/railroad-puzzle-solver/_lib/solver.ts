import {
  DIRECTIONS,
  type Grid,
  type PuzzleConfig,
  type RailPieceCountMap,
  type RailType,
  type Tile,
  type TileState,
} from "@/app/[locale]/railroad-puzzle-solver/_lib/types";
import {
  getNeighbor,
  isInGrid,
  RAIL_CONNECTIONS,
} from "@/app/[locale]/railroad-puzzle-solver/_lib/utils";

const RAIL_TYPES = Object.keys(RAIL_CONNECTIONS) as RailType[];

const NO_CELL = -1;

const ALL_DIRECTIONS = DIRECTIONS.map((_, index) => index);

// The rails that fit each entrance (by index in `DIRECTIONS`), in the order
// the solver tries them.
const RAIL_OPTIONS: RailOption[][] = DIRECTIONS.map((entrance) =>
  RAIL_TYPES.flatMap((railType, railTypeIndex) =>
    RAIL_CONNECTIONS[railType]
      .filter(([from]) => from === entrance)
      .map(([, to]) => ({
        railTypeIndex,
        exit: DIRECTIONS.indexOf(to),
      })),
  ),
);

type RailOption = {
  railTypeIndex: number;
  exit: number;
};

// Cells are numbered `y * width + x` and directions by their index in
// `DIRECTIONS`, so the opposite of `d` is `(d + 3) % 6`.
type Board = {
  tiles: Tile[];
  empty: Uint8Array;
  neighbors: Int16Array;
  start: number;
  startExit: number;
  goal: number;
  goalEntrance: number;
  stationOf: Int8Array;
  stationCells: number[];
  stationConnections: number[][];
  stationGoalDistances: number[];
};

type Search = {
  board: Board;
  occupied: Uint8Array;
  railsLeft: number[];
  railsLeftTotal: number;
  stationsVisited: boolean[];
  stationsVisitedCount: number;
  path: Tile[];
  maxLength: number;
  distances: Int16Array;
  queue: Int16Array;
  onSolution: () => boolean;
};

/*
 * The track is a path of tiles from the start to the goal through every
 * station, without crossing itself. It's searched depth first, placing the
 * rails in place and taking them back on the way out, and a branch is dropped
 * as soon as it can't be finished: before each tile, a breadth-first search
 * over the free tiles has to reach the goal and every station left, and the
 * rails left have to cover the shortest route through them (stations need no
 * rail). Without these checks, an inventory with no solution has the solver
 * try every track the grid allows.
 */
export function solveRailroadPuzzle(config: PuzzleConfig): Tile[] | null {
  const board = buildBoard(config.grid);

  if (!board) {
    return null;
  }

  let solution: Tile[] | null = null;

  const search = createSearch(
    board,
    config.availableRails,
    Number.POSITIVE_INFINITY,
    () => {
      solution = [
        ...search.path,
      ];

      return true;
    },
  );

  startSearch(search);

  return solution;
}

// Finds the tracks with the fewest tiles by searching with a growing length
// limit, and returns the rails each one uses, without duplicates.
export function findMinimalRailCounts(
  config: PuzzleConfig,
): RailPieceCountMap[] {
  const board = buildBoard(config.grid);

  if (!board) {
    return [];
  }

  const { availableRails } = config;
  const counts: RailPieceCountMap[] = [];

  const search = createSearch(board, availableRails, 0, () => {
    const count = {
      ...availableRails,
    };

    for (const [index, railType] of RAIL_TYPES.entries()) {
      count[railType] -= search.railsLeft[index];
    }

    if (!counts.some((other) => isSameRailCount(other, count))) {
      counts.push(count);
    }

    return false;
  });

  const longest = search.railsLeftTotal + board.stationCells.length;

  for (let length = 1; length <= longest && counts.length === 0; length++) {
    search.maxLength = length;
    startSearch(search);
  }

  return counts;
}

function buildBoard(grid: Grid): Board | null {
  const cellCount = grid.width * grid.height;
  const tiles = grid.tiles.flat();
  const empty = new Uint8Array(cellCount);
  const neighbors = new Int16Array(cellCount * 6).fill(NO_CELL);
  const stationOf = new Int8Array(cellCount).fill(-1);
  const stationCells: number[] = [];
  const stationConnections: number[][] = [];

  let start = NO_CELL;
  let startExit = 0;
  let goal = NO_CELL;
  let goalEntrance = 0;

  for (const tile of tiles) {
    const cell = tile.y * grid.width + tile.x;

    for (const [direction, name] of DIRECTIONS.entries()) {
      const [nx, ny] = getNeighbor(tile.x, tile.y, name);

      if (isInGrid(grid, nx, ny)) {
        neighbors[cell * 6 + direction] = ny * grid.width + nx;
      }
    }

    const { state } = tile;

    if (state.type === "EMPTY") {
      empty[cell] = 1;
    } else if (state.type === "START") {
      start = cell;
      startExit = DIRECTIONS.indexOf(state.exit);
    } else if (state.type === "GOAL") {
      goal = cell;
      goalEntrance = DIRECTIONS.indexOf(state.entrance);
    } else if (state.type === "STATION") {
      stationOf[cell] = stationCells.length;
      stationCells.push(cell);
      stationConnections.push(
        state.connections.map((d) => DIRECTIONS.indexOf(d)),
      );
    }
  }

  if (start === NO_CELL || goal === NO_CELL) {
    return null;
  }

  const board: Board = {
    tiles,
    empty,
    neighbors,
    start,
    startExit,
    goal,
    goalEntrance,
    stationOf,
    stationCells,
    stationConnections,
    stationGoalDistances: [],
  };

  const distances = new Int16Array(cellCount);
  const queue = new Int16Array(cellCount);
  const noneOccupied = new Uint8Array(cellCount);

  board.stationGoalDistances = stationCells.map((cell) => {
    measureDistances(board, noneOccupied, cell, distances, queue);

    return distances[goal];
  });

  return board;
}

function createSearch(
  board: Board,
  availableRails: RailPieceCountMap,
  maxLength: number,
  onSolution: () => boolean,
): Search {
  const cellCount = board.tiles.length;
  const railsLeft = RAIL_TYPES.map((railType) => availableRails[railType]);

  return {
    board,
    occupied: new Uint8Array(cellCount),
    railsLeft,
    railsLeftTotal: railsLeft.reduce((sum, count) => sum + count, 0),
    stationsVisited: board.stationCells.map(() => false),
    stationsVisitedCount: 0,
    path: [],
    maxLength,
    distances: new Int16Array(cellCount),
    queue: new Int16Array(cellCount),
    onSolution,
  };
}

function startSearch(search: Search) {
  const { neighbors, start, startExit } = search.board;

  visit(search, neighbors[start * 6 + startExit], (startExit + 3) % 6);
}

// Returns true when the search should stop.
function visit(search: Search, cell: number, entrance: number): boolean {
  const { board } = search;

  if (!canEnter(search, cell, entrance)) {
    return false;
  }

  if (cell === board.goal) {
    return (
      search.stationsVisitedCount === board.stationCells.length &&
      search.onSolution()
    );
  }

  if (!canFinish(search, cell)) {
    return false;
  }

  const station = board.stationOf[cell];

  if (station >= 0) {
    return passStation(search, cell, station, entrance);
  }

  return placeRail(search, cell, entrance);
}

function canEnter(search: Search, cell: number, entrance: number) {
  return (
    cell !== NO_CELL &&
    !search.occupied[cell] &&
    isOpenFrom(search.board, cell, entrance)
  );
}

function canFinish(search: Search, head: number) {
  const { board, distances } = search;

  measureDistances(board, search.occupied, head, distances, search.queue);

  let moves = distances[board.goal];

  if (moves < 0) {
    return false;
  }

  let stationsLeft = 0;

  for (let station = 0; station < board.stationCells.length; station++) {
    if (search.stationsVisited[station]) {
      continue;
    }

    const cell = board.stationCells[station];
    const toGoal = board.stationGoalDistances[station];

    if (distances[cell] < 0 || toGoal < 0) {
      return false;
    }

    stationsLeft++;
    moves = Math.max(moves, distances[cell] + toGoal);
  }

  // Every tile from the head up to the goal takes a rail, except stations.
  return (
    moves - stationsLeft <= search.railsLeftTotal &&
    search.path.length + moves <= search.maxLength
  );
}

// Fills `distances` with the number of moves from `from` to every tile a track
// could still reach (-1 for the rest). Stations are only entered and left
// through their connections and the goal only through its entrance, but
// which connection a station is left through isn't tracked, so this can be
// shorter than any real track: a lower bound.
function measureDistances(
  board: Board,
  occupied: Uint8Array,
  from: number,
  distances: Int16Array,
  queue: Int16Array,
) {
  distances.fill(-1);
  distances[from] = 0;
  queue[0] = from;

  let head = 0;
  let tail = 1;

  while (head < tail) {
    const cell = queue[head++];

    if (cell === board.goal) {
      continue;
    }

    const station = board.stationOf[cell];

    const exits =
      station >= 0 ? board.stationConnections[station] : ALL_DIRECTIONS;

    for (let index = 0; index < exits.length; index++) {
      const exit = exits[index];
      const next = board.neighbors[cell * 6 + exit];

      if (next === NO_CELL || distances[next] >= 0 || occupied[next]) {
        continue;
      }

      if (!isOpenFrom(board, next, (exit + 3) % 6)) {
        continue;
      }

      distances[next] = distances[cell] + 1;
      queue[tail++] = next;
    }
  }
}

function isOpenFrom(board: Board, cell: number, entrance: number) {
  if (cell === board.goal) {
    return entrance === board.goalEntrance;
  }

  const station = board.stationOf[cell];

  if (station >= 0) {
    return board.stationConnections[station].includes(entrance);
  }

  return board.empty[cell] === 1;
}

function passStation(
  search: Search,
  cell: number,
  station: number,
  entrance: number,
) {
  const { board } = search;
  const tile = board.tiles[cell];
  const exit = board.stationConnections[station].find((d) => d !== entrance);

  if (exit === undefined || tile.state.type !== "STATION") {
    return false;
  }

  search.occupied[cell] = 1;
  search.stationsVisited[station] = true;
  search.stationsVisitedCount++;

  search.path.push(
    placedTile(tile, {
      type: "STATION_RAIL_PIECE",
      railType: tile.state.railType,
      entrance: DIRECTIONS[entrance],
      exit: DIRECTIONS[exit],
    }),
  );

  const stop = visit(search, board.neighbors[cell * 6 + exit], (exit + 3) % 6);

  search.path.pop();
  search.stationsVisitedCount--;
  search.stationsVisited[station] = false;
  search.occupied[cell] = 0;

  return stop;
}

function placeRail(search: Search, cell: number, entrance: number) {
  const { board, railsLeft } = search;
  const tile = board.tiles[cell];

  let stop = false;

  search.occupied[cell] = 1;

  for (const { railTypeIndex, exit } of RAIL_OPTIONS[entrance]) {
    if (railsLeft[railTypeIndex] === 0) {
      continue;
    }

    const next = board.neighbors[cell * 6 + exit];
    const nextEntrance = (exit + 3) % 6;

    if (!canEnter(search, next, nextEntrance)) {
      continue;
    }

    railsLeft[railTypeIndex]--;
    search.railsLeftTotal--;

    search.path.push(
      placedTile(tile, {
        type: "RAIL_PIECE",
        railType: RAIL_TYPES[railTypeIndex],
        entrance: DIRECTIONS[entrance],
        exit: DIRECTIONS[exit],
      }),
    );

    stop = visit(search, next, nextEntrance);

    search.path.pop();
    search.railsLeftTotal++;
    railsLeft[railTypeIndex]++;

    if (stop) {
      break;
    }
  }

  search.occupied[cell] = 0;

  return stop;
}

function placedTile(tile: Tile, state: TileState): Tile {
  return {
    ...tile,
    state,
  };
}

function isSameRailCount(a: RailPieceCountMap, b: RailPieceCountMap) {
  return RAIL_TYPES.every((railType) => a[railType] === b[railType]);
}
