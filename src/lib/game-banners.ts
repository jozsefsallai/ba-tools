import type { Translate } from "@/i18n/types";

export function formatBannerDistance(t: Translate, distanceDays: number) {
  if (distanceDays > 1) {
    return t("static.banners.group.inDays", {
      count: distanceDays,
    });
  }

  if (distanceDays === 1) {
    return t("static.banners.group.tomorrow");
  }

  if (distanceDays === 0) {
    return t("static.banners.group.today");
  }

  if (distanceDays === -1) {
    return t("static.banners.group.yesterday");
  }

  return t("static.banners.group.daysAgo", {
    count: Math.abs(distanceDays),
  });
}
