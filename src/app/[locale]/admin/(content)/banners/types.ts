import type { LayoutStudent } from "@/lib/data/layout-students";

export type AdminBanner = {
  id: string;
  name: string | null;
  startDate: string;
  endDate: string;
  freePulls: number;
  isSelectablePickup: boolean;
  createdAt: string;
  updatedAt: string;
  pickupStudents: LayoutStudent[];
};

export type EmptyBannerGroup = {
  key: string;
  startDate: string;
  endDate: string;
};
