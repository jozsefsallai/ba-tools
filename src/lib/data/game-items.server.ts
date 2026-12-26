import "server-only";

import { unstable_cache } from "next/cache";
import {
  LAYOUT_GAME_DATA_REVALIDATE,
  STUDENTS_CACHE_TAG,
} from "@/lib/data/layout-cache";
import { db } from "@/lib/db";
import { EquipmentKind, type ParcelType, type Prisma } from "~prisma";

export type GameItemSummary = Prisma.GameItemGetPayload<{
  select: typeof summarySelect;
}>;

type ParcelRef = {
  parcelType: ParcelType;
  parcelId: number;
};

const summarySelect = {
  parcelType: true,
  itemId: true,
  name: true,
  nameJP: true,
  iconName: true,
  rarity: true,
  itemCategory: true,
  equipmentCategory: true,
  tier: true,
} as const satisfies Prisma.GameItemSelect;

export async function getGameItems(
  parcels: ParcelRef[],
): Promise<GameItemSummary[]> {
  const ids = new Map<ParcelType, Set<number>>();

  for (const { parcelType, parcelId } of parcels) {
    ids.set(parcelType, (ids.get(parcelType) ?? new Set()).add(parcelId));
  }

  return await db.gameItem.findMany({
    where: {
      OR: [
        ...ids,
      ].map(([parcelType, itemIds]) => ({
        parcelType,
        itemId: {
          in: [
            ...itemIds,
          ],
        },
      })),
    },
    select: summarySelect,
  });
}

export const getCachedWornEquipment = unstable_cache(
  () =>
    db.gameItem.findMany({
      where: {
        parcelType: "Equipment",
        equipmentCategory: {
          in: Object.values(EquipmentKind),
        },
        NOT: {
          iconName: {
            endsWith: "_Piece",
          },
        },
      },
      select: {
        itemId: true,
        equipmentCategory: true,
        tier: true,
      },
    }),
  [
    "worn-equipment",
  ],
  {
    revalidate: LAYOUT_GAME_DATA_REVALIDATE,
    tags: [
      STUDENTS_CACHE_TAG,
    ],
  },
);
