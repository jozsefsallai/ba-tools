export const STICK_RADIUS_PX = 48;

/** `x` and `y` are in pixels, and the push goes from -1 to 1. */
export type Stick = {
  x: number;
  y: number;
  pushX: number;
  pushY: number;
};
