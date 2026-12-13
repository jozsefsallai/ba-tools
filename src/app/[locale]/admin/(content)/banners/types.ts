import type { serializeGameBanner } from "@/lib/admin/serialize-game-banner";

export type AdminBanner = ReturnType<typeof serializeGameBanner>;

export type EmptyBannerGroup = {
  key: string;
  startDate: string;
  endDate: string;
};
