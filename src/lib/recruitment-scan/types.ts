import type { PixelImage } from "@/lib/inventory-scan/types";
import type { RecruitmentKind } from "@/lib/recruitment";

export type { PixelImage };

/** The students' icons, as the PvP icon catalog describes them. */
export type StudentTemplates = {
  ids: string[];
  /** `PVP_ICON_TEMPLATE_BYTES` per student */
  pixels: Uint8Array;
  /** Whether the student can be recruited as a 3★ student */
  threeStar: boolean[];
};

/** A part of the screenshot, in shares of its width and height. */
export type Region = {
  left: number;
  top: number;
  width: number;
  height: number;
};

/** How far right a card's top edge is from its bottom edge, per its height. */
export const CARD_LEAN = 0.154;

export type ScannedCard = {
  stars: number;
  /** Whether the card is marked as the banner's pick-up student */
  pickup: boolean;
  /** Who a 3★ card shows, when the portrait is recognized */
  studentId: string | null;
  /** Coarse colors of the portrait, for telling apart two recruitments */
  signature: Uint8Array;
  /** The card's box at half its height: it leans right by `CARD_LEAN` */
  region: Region;
};

/** What a screenshot of the recruitment results shows, before its numbers are read. */
export type RecruitmentScreenshotScan = {
  /** In the order the students were recruited */
  cards: ScannedCard[];
  /** The banner type, from the charge bar's color */
  kind: RecruitmentKind | null;
  /** The charge as the bar's fill shows it, which can be off by a few */
  chargeRange:
    | [
        number,
        number,
      ]
    | null;
  /** The charge and Recruitment Mileage, as dark text on white */
  chargeText: PixelImage | null;
  mileageText: PixelImage | null;
  /** Where those two are on the screenshot */
  chargeRegion: Region | null;
  mileageRegion: Region | null;
  /** The pick-up student the banner's charge rewards */
  bannerStudentId: string | null;
};
