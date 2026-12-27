import type {
  ExportEntry,
  InventoryExporter,
} from "@/lib/inventory-scan/exporters/types";
import type { ScopedItem } from "@/lib/inventory-scan/scope";
import { JUSTIN_PLANNER, parseJustinPlannerFile } from "@/lib/justin-planner";

const WEAPON_PARTS: Record<string, string> = {
  A: "Spring",
  B: "Hammer",
  C: "Barrel",
  Z: "Needle",
};

const SECRET_TECH_SHEET_ID = 9998;
const SECRET_TECH_NOTES_ID = 9999;
const SHEETS_PER_NOTE = 15;

function isSecretTechSheet({ parcelType, itemId }: ScopedItem) {
  return parcelType === "Item" && itemId === SECRET_TECH_SHEET_ID;
}

/** The planner's key for an item, from its `owned_materials`. */
function materialKey(item: ScopedItem) {
  const { group, itemId, series, tier } = item;

  if (isSecretTechSheet(item)) {
    return null;
  }

  switch (group) {
    case "reports":
      return `XP_${tier}`;
    case "stones":
      return `GXP_${tier}`;
    case "weaponParts":
      return WEAPON_PARTS[series] ? `T${tier}_${WEAPON_PARTS[series]}` : null;
    case "choiceBoxes":
      return `Choice_T${tier}`;
    case "blueprints":
      return tier === 0 ? `G_${series}` : `T${tier}_${series}`;
    case "bluRays":
    case "techNotes":
    case "artifacts":
    case "workbooks":
      return String(itemId);
    case "gifts":
      // Collaboration gifts have much higher ids and aren't in the planner
      return itemId < 5996 ? String(itemId) : null;
  }
}

function toMaterials(entries: ExportEntry[]) {
  const materials: Record<string, number> = {};

  for (const { item, count } of entries) {
    const key = materialKey(item);

    if (key) {
      materials[key] = count;
    }
  }

  const sheets = entries.find(({ item }) => isSecretTechSheet(item));

  if (sheets && SECRET_TECH_NOTES_ID in materials) {
    materials[SECRET_TECH_NOTES_ID] += Math.floor(
      sheets.count / SHEETS_PER_NOTE,
    );
  }

  return materials;
}

export const justinPlannerExporter: InventoryExporter = {
  id: "justin-planner",
  ...JUSTIN_PLANNER,
  filename: "justin-planner-inventory.json",
  supports: (item) => isSecretTechSheet(item) || materialKey(item) !== null,
  // A partial import changes only the materials it lists
  export: (entries) =>
    JSON.stringify(
      {
        exportVersion: 2,
        import_type: "partial",
        characters: [],
        owned_materials: toMaterials(entries),
      },
      null,
      2,
    ),
  update: (base, entries) => {
    const data = parseJustinPlannerFile(base);

    return JSON.stringify({
      ...data,
      owned_materials: {
        ...data.owned_materials,
        ...toMaterials(entries),
      },
    });
  },
};
