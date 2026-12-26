import type { PixelImage, Rect } from "@/lib/inventory-scan/types";
import type { Doc } from "~convex/dataModel";
import type { EquipmentKind } from "~prisma";

export const ROSTER_SCAN_LANGUAGES = [
  "en",
  "kr",
  "tw",
  "th",
  "jp",
] as const;

export type RosterScanLanguage = (typeof ROSTER_SCAN_LANGUAGES)[number];

type SavedStudent = Doc<"roster">["students"][number];

/** Doesn't have what couldn't be read. */
export type ScannedValues = Partial<
  Omit<SavedStudent, "studentId" | "ueLevel" | "featuredBorrowSlot">
> & {
  ueLevel?: SavedStudent["ueLevel"] | null;
};

export type ScannedField = keyof ScannedValues;

export type NumericField = Exclude<ScannedField, "starLevel" | "ueLevel">;

export type ScanRegion = "profile" | "talents" | "skills" | "weapon" | "gear";

export type RosterScreenshotScan = {
  width: number;
  height: number;
  regions: Record<ScanRegion, Rect>;
  language: RosterScanLanguage;
  studentId: string | null;
  studentUncertain: boolean;
  values: ScannedValues;
  /** Also has what couldn't be read at all */
  uncertain: ScannedField[];
};

export type StudentName = {
  id: string;
  name: string;
};

export type StudentNames = Record<RosterScanLanguage, StudentName[]>;

export type StudentEquipment = Record<string, EquipmentKind[]>;

export type GearIcon = {
  kind: EquipmentKind;
  tier: number;
  /** RGBA, in the size of the item icon catalog's */
  pixels: Uint8Array;
};

export type { PixelImage, Rect };
