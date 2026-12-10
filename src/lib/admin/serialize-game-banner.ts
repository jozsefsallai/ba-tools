import type { LayoutStudent } from "@/lib/data/layout-students";
import type { GameBanner } from "~prisma";

export function serializeGameBanner(
  banner: GameBanner & {
    pickupStudents: LayoutStudent[];
  },
) {
  return {
    id: banner.id,
    name: banner.name,
    startDate: banner.startDate.toISOString(),
    endDate: banner.endDate.toISOString(),
    freePulls: banner.freePulls,
    isSelectablePickup: banner.isSelectablePickup,
    createdAt: banner.createdAt.toISOString(),
    updatedAt: banner.updatedAt.toISOString(),
    pickupStudents: banner.pickupStudents,
  };
}
