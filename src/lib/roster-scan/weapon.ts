import type { ScannedValues } from "@/lib/roster-scan/types";

export const WEAPON_STAR_LEVEL = 5;

/** Every 5-star student has a weapon, so without one it wasn't read. */
export function lacksWeapon({ starLevel, ueLevel }: ScannedValues) {
  return starLevel === WEAPON_STAR_LEVEL && !ueLevel;
}
