import type { BoardState } from "@/app/[locale]/inventory-management/_lib/board";

export const MAX_SAVE_NAME_LENGTH = 60;

export type Snapshot = {
  board: BoardState;
  presetId: string | null;
  roundIndex: number;
};

export type SaveLocation = "account" | "device";

export type DeviceSave = Snapshot & {
  id: string;
  name: string;
  updatedAt: number;
};

export type InventorySave = DeviceSave & {
  location: SaveLocation;
};

export type SaveRef = Pick<InventorySave, "id" | "location">;

export function isSameSave(a: SaveRef | null, b: SaveRef | null) {
  return a?.id === b?.id && a?.location === b?.location;
}

// Compares what a save holds, whatever the objects' key order.
function snapshotKey({ presetId, roundIndex, board }: Snapshot) {
  return JSON.stringify([
    presetId,
    roundIndex,
    board.items.map((item) => [
      item.width,
      item.height,
      item.count,
    ]),
    board.emptyCells.map((cell) => [
      cell.x,
      cell.y,
    ]),
    board.placedItems.map((placed) => [
      placed.item,
      placed.x,
      placed.y,
      placed.width,
      placed.height,
    ]),
  ]);
}

export function isSameSnapshot(a: Snapshot, b: Snapshot) {
  return snapshotKey(a) === snapshotKey(b);
}
