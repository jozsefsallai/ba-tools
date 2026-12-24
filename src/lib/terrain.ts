import type { StaticImageData } from "next/image";
import moodA from "@/assets/images/mood_a.png";
import moodB from "@/assets/images/mood_b.png";
import moodC from "@/assets/images/mood_c.png";
import moodD from "@/assets/images/mood_d.png";
import moodS from "@/assets/images/mood_s.png";
import moodSS from "@/assets/images/mood_ss.png";
import terrainIndoor from "@/assets/images/terrain_indoor.png";
import terrainOutdoor from "@/assets/images/terrain_outdoor.png";
import terrainStreet from "@/assets/images/terrain_street.png";
import { clamp } from "@/lib/math";
import type { Terrain } from "~prisma";

export const TERRAIN_GRADES_ASC = [
  "D",
  "C",
  "B",
  "A",
  "S",
  "SS",
] as const;

export const TERRAIN_GRADES_DESC = [
  ...TERRAIN_GRADES_ASC,
].reverse();

export const TERRAIN_ICONS: Record<Terrain, StaticImageData> = {
  Street: terrainStreet,
  Outdoor: terrainOutdoor,
  Indoor: terrainIndoor,
};

export const TERRAIN_MOOD_ICONS: Record<TerrainGrade, StaticImageData> = {
  D: moodD,
  C: moodC,
  B: moodB,
  A: moodA,
  S: moodS,
  SS: moodSS,
};

export type TerrainGrade = (typeof TERRAIN_GRADES_ASC)[number];

export function getTerrainGrade(adaptation: number) {
  return TERRAIN_GRADES_ASC[
    clamp(adaptation, 0, TERRAIN_GRADES_ASC.length - 1)
  ];
}
