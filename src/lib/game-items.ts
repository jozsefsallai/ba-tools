import type { ParcelType } from "~prisma";

/** Map key for a `GameItem`, e.g. `Equipment:101003`. */
export function gameItemKey(parcelType: ParcelType, itemId: number) {
  return `${parcelType}:${itemId}`;
}
