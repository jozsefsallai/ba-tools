export const CAFES = [
  1,
  2,
] as const;

export const MAX_VISITORS = 5;
export const MAX_VISITS_PER_SAVE = 100;
export const MAX_PINNED_STUDENTS = 12;
export const MAX_FURNITURE_COUNT = 99;

export type CafeNumber = (typeof CAFES)[number];

export function emptyCafeCounts() {
  return Object.fromEntries(
    CAFES.map((cafe) => [
      cafe,
      0,
    ]),
  ) as Record<CafeNumber, number>;
}
