import type { AttackType } from "~prisma";

export const ATTACK_TYPE_COLORS: Partial<Record<AttackType, string>> = {
  Explosion: "bg-type-red",
  Pierce: "bg-type-yellow",
  Mystic: "bg-type-blue",
  Sonic: "bg-type-purple",
  Chemical: "bg-type-green",
};
