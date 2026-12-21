import "server-only";

import { unstable_cache } from "next/cache";
import {
  FURNITURE_CACHE_TAG,
  LAYOUT_GAME_DATA_REVALIDATE,
} from "@/lib/data/layout-cache";
import { db } from "@/lib/db";
import type { Prisma } from "~prisma";

const furnitureSelect = {
  id: true,
  name: true,
  nameJP: true,
  nameKR: true,
  nameTW: true,
  nameTH: true,
  iconName: true,
  rarity: true,
  category: true,
  studentIds: true,
  isReleasedGlobal: true,
} as const satisfies Prisma.FurnitureSelect;

export type InteractiveFurniture = Prisma.FurnitureGetPayload<{
  select: typeof furnitureSelect;
}>;

export const getInteractiveFurniture: () => Promise<InteractiveFurniture[]> =
  unstable_cache(
    () =>
      db.furniture.findMany({
        select: furnitureSelect,
        orderBy: {
          id: "asc",
        },
      }),
    [
      "interactive-furniture",
    ],
    {
      revalidate: LAYOUT_GAME_DATA_REVALIDATE,
      tags: [
        FURNITURE_CACHE_TAG,
      ],
    },
  );
