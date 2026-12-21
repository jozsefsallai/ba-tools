import type { PixelImage } from "@/lib/inventory-scan/types";
import type { PortraitTemplates } from "@/lib/pvp/portrait-match";
import type { Region } from "@/lib/recruitment-scan/types";

/** How far right a portrait's top edge is from its bottom edge, per its height. */
export const PORTRAIT_LEAN = 0.195;

export type ScannedVisitor = {
  studentId: string | null;
  uncertain: boolean;
  /** The portrait's box at half its height: it leans right by `PORTRAIT_LEAN` */
  region: Region;
};

export type CafeVisitScreenshotScan = {
  visitors: ScannedVisitor[];
};

export type { PixelImage, PortraitTemplates, Region };
