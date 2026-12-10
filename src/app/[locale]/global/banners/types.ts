import type { LayoutStudent } from "@/lib/data/layout-students";

export type PublicBannerStudent = {
  id: string;
  devName: string;
  schaleDbId: number;
  name: string;
  lastName: string;
  firstName: string;
  combatRole: LayoutStudent["combatRole"];
  attackType: LayoutStudent["attackType"];
  rarity: number;
  isFestGlobal: boolean;
  isLimitedGlobal: boolean;
};

export type PublicGameBanner = {
  id: string;
  name: string | null;
  startDate: Date;
  endDate: Date;
  freePulls: number;
  isSelectablePickup: boolean;
  createdAt: Date;
  updatedAt: Date;
  pickupStudents: PublicBannerStudent[];
};

export type BannerGroups = Map<string, Array<PublicGameBanner>>;

export type BannerStudent = PublicBannerStudent;
