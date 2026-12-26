import { resample } from "@/lib/inventory-scan/resample";
import type { Panel } from "@/lib/roster-scan/layout";
import { type Ink, soften } from "@/lib/roster-scan/text";
import type { PixelImage, Rect } from "@/lib/roster-scan/types";

// What's around a label has less red than this. The heart's edge has a lot of
// red, so less is enough there
const HEART_OUTSIDE_RED = 130;
const TIER_OUTSIDE_RED = 160;

const TIER_TEXT_RED = 160;

// Thin digits on small images are hardly darker than this
const HEART_TEXT_RED = 215;

// How many pixels the heart's edge can take to get as light as the heart
const MAX_HEART_EDGE = 3;

// The EXP bar's gray is darker than this in at least one channel
const WHITE_FROM = 130;

/** In the pixels of a 2000x1250 screenshot. */
export type Box = Rect;

/** Red, green and blue of each pixel, one after the other. */
export type ColorPatch = {
  width: number;
  height: number;
  colors: Float32Array;
};

type LabelMask = {
  outside: Uint8Array;
  /** Soft edges that are wider than a pixel */
  edge?: Uint8Array;
};

type InkOf = (red: number, green: number, blue: number) => number;

export function readPatch(
  image: PixelImage,
  panel: Panel,
  { x, y, width, height }: Box,
): ColorPatch {
  return {
    width,
    height,
    colors: resample(
      image,
      panel.left + x * panel.scale,
      panel.top + y * panel.scale,
      panel.scale,
      width,
      height,
    ),
  };
}

export function toInk({ width, height, colors }: ColorPatch, inkOf: InkOf) {
  const values = new Float32Array(width * height);

  for (let i = 0; i < values.length; i++) {
    values[i] = inkOf(colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2]);
  }

  return soften({
    width,
    height,
    values,
  });
}

export function shareOf(
  { colors }: ColorPatch,
  matches: (red: number, green: number, blue: number) => boolean,
) {
  let count = 0;

  for (let i = 0; i < colors.length; i += 3) {
    count += matches(colors[i], colors[i + 1], colors[i + 2]) ? 1 : 0;
  }

  return count / (colors.length / 3);
}

/** White text on navy, without the gray EXP bar next to the level. */
export function whiteInk(red: number, green: number, blue: number) {
  return Math.max(0, Math.min(red, green, blue) - WHITE_FROM);
}

export function darkInk(red: number, green: number, blue: number) {
  return 255 - (red + green + blue) / 3;
}

export function badgeInk(red: number) {
  return red;
}

export function tealInk(red: number, green: number, blue: number) {
  return Math.max(0, Math.min(green - red, blue - red, TIER_TEXT_RED - red));
}

/** Also has the label's own outline, wherever the patch's border cuts it. */
function outsideOfTier({ width, height, colors }: ColorPatch) {
  const outside = new Uint8Array(width * height);
  const queue: number[] = [];

  function visit(x: number, y: number) {
    const i = y * width + x;

    if (
      x >= 0 &&
      y >= 0 &&
      x < width &&
      y < height &&
      !outside[i] &&
      colors[i * 3] < TIER_OUTSIDE_RED
    ) {
      outside[i] = 1;
      queue.push(i);
    }
  }

  for (let x = 0; x < width; x++) {
    visit(x, 0);
    visit(x, height - 1);
  }

  for (let y = 0; y < height; y++) {
    visit(0, y);
    visit(width - 1, y);
  }

  for (let i = queue.pop(); i !== undefined; i = queue.pop()) {
    const x = i % width;
    const y = Math.floor(i / width);

    visit(x - 1, y);
    visit(x + 1, y);
    visit(x, y - 1);
    visit(x, y + 1);
  }

  return outside;
}

/**
 * Only goes in straight lines from the patch's border. In blurry images, the foot
 * of a 2 can touch the heart's edge, and going around corners would leave out the
 * whole digit.
 */
function maskOfHeart({ width, height, colors }: ColorPatch): LabelMask {
  const outside = new Uint8Array(width * height);
  const edge = new Uint8Array(width * height);

  function markLine(start: number, step: number, length: number) {
    function redAt(n: number) {
      return colors[(start + n * step) * 3];
    }

    let n = 0;

    for (; n < length && redAt(n) < HEART_OUTSIDE_RED; n++) {
      outside[start + n * step] = 1;
    }

    // The heart is cut off here, so there's no edge
    if (n === 0) {
      return;
    }

    const edgeEnd = Math.min(n + MAX_HEART_EDGE, length);

    for (; n < edgeEnd; n++) {
      edge[start + n * step] = 1;

      if (
        n + 1 === length ||
        redAt(n) >= HEART_TEXT_RED ||
        redAt(n + 1) <= redAt(n)
      ) {
        return;
      }
    }
  }

  for (let x = 0; x < width; x++) {
    markLine(x, width, height);
    markLine((height - 1) * width + x, -width, height);
  }

  for (let y = 0; y < height; y++) {
    markLine(y * width, 1, width);
    markLine((y + 1) * width - 1, -1, width);
  }

  return {
    outside,
    edge,
  };
}

function labelInk(
  { width, height, colors }: ColorPatch,
  { outside, edge }: LabelMask,
  textRed: number,
): Ink {
  const values = new Float32Array(width * height);
  const ignored = new Uint8Array(width * height);

  for (let i = 0; i < values.length; i++) {
    const x = i % width;

    if (outside[i]) {
      continue;
    }

    values[i] = Math.max(0, textRed - colors[i * 3]);

    // The outline's soft edge, which text can blend into on small images
    ignored[i] =
      edge?.[i] ||
      (x > 0 && outside[i - 1]) ||
      (x < width - 1 && outside[i + 1]) ||
      outside[i - width] ||
      outside[i + width] ||
      0;
  }

  return {
    ...soften({
      width,
      height,
      values,
    }),
    ignored,
  };
}

export function heartInk(patch: ColorPatch) {
  return labelInk(patch, maskOfHeart(patch), HEART_TEXT_RED);
}

export function tierInk(patch: ColorPatch) {
  const mask = {
    outside: outsideOfTier(patch),
  };

  return labelInk(patch, mask, TIER_TEXT_RED);
}
