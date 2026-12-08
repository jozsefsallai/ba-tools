import type { InventoryManagementItem } from "@/workers/types";

export const BOARD_WIDTH = 9;
export const BOARD_HEIGHT = 5;
export const BOARD_CELLS = BOARD_WIDTH * BOARD_HEIGHT;

export type ItemIndex = 0 | 1 | 2;
export const ITEM_INDEXES: ItemIndex[] = [
  0,
  1,
  2,
];

export type CellCoords = {
  x: number;
  y: number;
};

export type PlacedItem = {
  item: ItemIndex;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type BoardState = {
  items: [
    InventoryManagementItem,
    InventoryManagementItem,
    InventoryManagementItem,
  ];
  emptyCells: CellCoords[];
  placedItems: PlacedItem[];
};

export function emptyBoard(items: BoardState["items"]): BoardState {
  return {
    items,
    emptyCells: [],
    placedItems: [],
  };
}

export function cellKey(x: number, y: number) {
  return y * BOARD_WIDTH + x;
}

export function placedItemCells(placed: PlacedItem): CellCoords[] {
  const cells: CellCoords[] = [];

  for (let y = placed.y; y < placed.y + placed.height; y++) {
    for (let x = placed.x; x < placed.x + placed.width; x++) {
      cells.push({
        x,
        y,
      });
    }
  }

  return cells;
}

export function openedCells(board: BoardState): CellCoords[] {
  return [
    ...board.emptyCells,
    ...board.placedItems.flatMap(placedItemCells),
  ];
}

export function placedItemAt(
  board: BoardState,
  x: number,
  y: number,
): PlacedItem | undefined {
  return board.placedItems.find(
    (placed) =>
      x >= placed.x &&
      x < placed.x + placed.width &&
      y >= placed.y &&
      y < placed.y + placed.height,
  );
}

export function canPlace(board: BoardState, candidate: PlacedItem) {
  if (
    candidate.x < 0 ||
    candidate.y < 0 ||
    candidate.x + candidate.width > BOARD_WIDTH ||
    candidate.y + candidate.height > BOARD_HEIGHT
  ) {
    return false;
  }

  return placedItemCells(candidate).every(
    (cell) => !placedItemAt(board, cell.x, cell.y),
  );
}

export function setCellsEmpty(
  board: BoardState,
  cells: CellCoords[],
  open: boolean,
): BoardState {
  const keys = new Set(cells.map((cell) => cellKey(cell.x, cell.y)));

  const remaining = board.emptyCells.filter(
    (cell) => !keys.has(cellKey(cell.x, cell.y)),
  );

  if (!open) {
    return {
      ...board,
      emptyCells: remaining,
    };
  }

  const covered = new Set(
    board.placedItems
      .flatMap(placedItemCells)
      .map((cell) => cellKey(cell.x, cell.y)),
  );

  return {
    ...board,
    emptyCells: [
      ...remaining,
      ...cells.filter((cell) => !covered.has(cellKey(cell.x, cell.y))),
    ],
  };
}

export function placeItem(board: BoardState, placed: PlacedItem): BoardState {
  return {
    ...board,
    items: board.items.map((item, index) =>
      index === placed.item
        ? {
            ...item,
            count: Math.max(item.count - 1, 0),
          }
        : item,
    ) as BoardState["items"],
    emptyCells: setCellsEmpty(board, placedItemCells(placed), false).emptyCells,
    placedItems: [
      ...board.placedItems,
      placed,
    ],
  };
}

export function removePlacedItem(
  board: BoardState,
  placed: PlacedItem,
): BoardState {
  return {
    ...board,
    items: board.items.map((item, index) =>
      index === placed.item
        ? {
            ...item,
            count: item.count + 1,
          }
        : item,
    ) as BoardState["items"],
    placedItems: board.placedItems.filter((other) => other !== placed),
  };
}

export function updateItem(
  board: BoardState,
  index: ItemIndex,
  changes: Partial<InventoryManagementItem>,
): BoardState {
  return {
    ...board,
    items: board.items.map((item, other) =>
      other === index
        ? {
            ...item,
            ...changes,
          }
        : item,
    ) as BoardState["items"],
  };
}
