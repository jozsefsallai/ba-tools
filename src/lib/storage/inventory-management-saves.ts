import {
  type BoardState,
  type CellCoords,
  cellKey,
  type PlacedItem,
  placedItemCells,
} from "@/app/[locale]/inventory-management/_lib/board";
import type { DeviceSave } from "@/app/[locale]/inventory-management/_lib/saves";
import { Storage } from "@/lib/storage";
import type { InventoryManagementItem } from "@/workers/types";

const LEGACY_SLOTS = [
  "slot1",
  "slot2",
  "slot3",
] as const;

type LegacySlot = {
  savedAt: number;
  presetId?: string;
  roundIndex?: number;
  first: InventoryManagementItem;
  second: InventoryManagementItem;
  third: InventoryManagementItem;
  blockedCells: CellCoords[];
  placedItems?: PlacedItem[];
};

type LegacyData = Partial<Record<(typeof LEGACY_SLOTS)[number], LegacySlot>>;

type OldestLegacyData = Omit<LegacySlot, "savedAt">;

type DeviceSavesData = {
  saves: DeviceSave[];
};

function legacyBoard(slot: Omit<LegacySlot, "savedAt">): BoardState {
  const placedItems = slot.placedItems ?? [];

  const covered = new Set(
    placedItems.flatMap(placedItemCells).map((cell) => cellKey(cell.x, cell.y)),
  );

  return {
    items: [
      slot.first,
      slot.second,
      slot.third,
    ],
    emptyCells: slot.blockedCells.filter(
      (cell) => !covered.has(cellKey(cell.x, cell.y)),
    ),
    placedItems,
  };
}

function legacySaves(data: LegacyData | OldestLegacyData): DeviceSave[] {
  const slots: LegacyData =
    "blockedCells" in data
      ? {
          slot1: {
            ...data,
            savedAt: Date.now(),
          },
        }
      : data;

  return LEGACY_SLOTS.flatMap((slot, index) => {
    const saved = slots[slot];

    if (!saved) {
      return [];
    }

    return {
      id: slot,
      name: `Slot ${index + 1}`,
      updatedAt: Number.isFinite(saved.savedAt) ? saved.savedAt : Date.now(),
      presetId: saved.presetId ?? null,
      roundIndex: saved.roundIndex ?? 0,
      board: legacyBoard(saved),
    };
  });
}

class InventoryManagementSavesStorage extends Storage<DeviceSavesData> {
  private legacy = new Storage<LegacyData | OldestLegacyData>("aoi_inventory");

  constructor() {
    super("inventory_management_saves");
  }

  list(): DeviceSave[] {
    const data = this.get();

    if (data) {
      return data.saves;
    }

    const legacy = this.legacy.get();

    if (!legacy) {
      return [];
    }

    const saves = legacySaves(legacy);

    this.replace(saves);
    this.legacy.clear();

    return saves;
  }

  replace(saves: DeviceSave[]) {
    this.set({
      saves,
    });
  }

  put(save: DeviceSave) {
    const saves = this.list();

    if (!saves.some((other) => other.id === save.id)) {
      this.replace([
        ...saves,
        save,
      ]);

      return;
    }

    this.replace(saves.map((other) => (other.id === save.id ? save : other)));
  }

  removeUnchanged(removed: DeviceSave[]) {
    const unchanged = new Set(
      removed.map((save) => `${save.id}:${save.updatedAt}:${save.name}`),
    );

    this.replace(
      this.list().filter(
        (save) => !unchanged.has(`${save.id}:${save.updatedAt}:${save.name}`),
      ),
    );
  }

  remove(id: string) {
    this.replace(this.list().filter((save) => save.id !== id));
  }
}

export const inventoryManagementSavesStorage =
  new InventoryManagementSavesStorage();
