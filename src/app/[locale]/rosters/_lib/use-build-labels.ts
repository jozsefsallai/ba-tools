import { useTranslations } from "next-intl";
import type { LayoutStudent } from "@/lib/data/layout-students";
import type { ScannedField } from "@/lib/roster-scan/types";

const LABEL_KEYS = {
  starLevel: "star",
  ueLevel: "star",
  level: "level",
  relationshipRank: "bond",
  ex: "ex",
  basic: "basic",
  enhanced: "enhanced",
  sub: "sub",
  equipmentSlot1: "slot1",
  equipmentSlot2: "slot2",
  equipmentSlot3: "slot3",
  equipmentSlot4: "bondItem",
  hpLevel: "hp",
  attackLevel: "attack",
  healLevel: "healing",
} as const satisfies Record<ScannedField, string>;

const EQUIPMENT_SLOTS: ScannedField[] = [
  "equipmentSlot1",
  "equipmentSlot2",
  "equipmentSlot3",
];

export function useBuildLabels() {
  const t = useTranslations();

  return function labelOf(field: ScannedField, student: LayoutStudent) {
    const equipment = student.equipment[EQUIPMENT_SLOTS.indexOf(field)];

    if (equipment) {
      return t(`common.equipment.${equipment}`);
    }

    return t(`tools.roster.rosterItemEditor.${LABEL_KEYS[field]}`);
  };
}
