import type { UsageRole } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/students";
import type { CombatColor } from "@/lib/combat-colors";

export const ROLE_COLORS: Record<UsageRole, string> = {
  all: "#8b5cf6",
  attack: "#e8590c",
  defense: "#2f7df6",
};

export const TYPE_COLOR_CLASSES: Record<CombatColor, string> = {
  red: "bg-type-red",
  yellow: "bg-type-yellow",
  blue: "bg-type-blue",
  purple: "bg-type-purple",
  green: "bg-type-green",
};
