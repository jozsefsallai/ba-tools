import type { ScopedItem } from "@/lib/inventory-scan/scope";

export type ScannedGifts = {
  gifts: Map<number, number>;
  giftBoxes: number | null;
};

export const isGiftChoiceBox = (item: ScopedItem) =>
  item.group === "gifts" && item.series === "Selection";

export function scannedGifts(
  entries: {
    item: ScopedItem;
    count: number | null;
  }[],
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
    } else if (item.parcelType === "Item" && giftIds.has(item.itemId)) {
      gifts.set(item.itemId, count);
    }
  }

  return {
    gifts,
    giftBoxes,
  };
}

export function mergeScannedGifts(
  current: {
    id: number;
    count: number;
  }[],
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
  entries: {
    item: ScopedItem;
    count: number | null;
  }[],
  giftIds: ReadonlySet<number>,
  previous: (item: ScopedItem) => number | null,
) {
  return entries.flatMap(({ item, count }) =>
    count !== null &&
    item.group === "gifts" &&
    (isGiftChoiceBox(item) ||
      (item.parcelType === "Item" && giftIds.has(item.itemId)))
      ? [
          {
            item,
            count,
            previous: previous(item),
          },
        ]
      : [],
  );
}
