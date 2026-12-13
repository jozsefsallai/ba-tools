import type { ScopedItem } from "@/lib/inventory-scan/scope";
import type { Doc } from "~convex/dataModel";

export type ScannedGifts = {
  gifts: Map<number, number>;
  giftBoxes: number | null;
};

type ScannedCount = {
  item: ScopedItem;
  count: number | null;
};

export function isGiftChoiceBox(item: ScopedItem) {
  return item.group === "gifts" && item.series === "Selection";
}

function isKnownGift(item: ScopedItem, giftIds: ReadonlySet<number>) {
  return item.parcelType === "Item" && giftIds.has(item.itemId);
}

export function scannedGifts(
  entries: ScannedCount[],
  giftIds: ReadonlySet<number>,
): ScannedGifts {
  const gifts = new Map<number, number>();

  let giftBoxes: number | null = null;

  for (const { item, count } of entries) {
    if (count === null || item.group !== "gifts") {
      continue;
    }

    if (isGiftChoiceBox(item)) {
      giftBoxes = count;
    } else if (isKnownGift(item, giftIds)) {
      gifts.set(item.itemId, count);
    }
  }

  return {
    gifts,
    giftBoxes,
  };
}

export function mergeScannedGifts(
  current: Doc<"giftInventory">["gifts"],
  scanned: ScannedGifts,
) {
  const counts = new Map(
    current.map(({ id, count }) => [
      id,
      count,
    ]),
  );

  for (const [id, count] of scanned.gifts) {
    counts.set(id, count);
  }

  return [
    ...counts,
  ].map(([id, count]) => ({
    id,
    count,
  }));
}

export function scannedGiftRows(
  entries: ScannedCount[],
  giftIds: ReadonlySet<number>,
  previous: (item: ScopedItem) => number | null,
) {
  return entries.flatMap(({ item, count }) => {
    const isGift =
      item.group === "gifts" &&
      (isGiftChoiceBox(item) || isKnownGift(item, giftIds));

    if (count === null || !isGift) {
      return [];
    }

    return [
      {
        item,
        count,
        previous: previous(item),
      },
    ];
  });
}
