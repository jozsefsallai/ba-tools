import type { PixelImage } from "@/lib/roster-scan/types";

// How far apart the page's two panels are depends on the aspect ratio, so each one
// is found by a navy bar of its own. Positions are in the pixels of a 2000x1250
// screenshot
const STATS_HEADER: Bar = {
  left: 1064,
  top: 357,
  length: 810,
  lean: 7,
  height: 44,
};

// The same header up to the button in it. Small, compressed screenshots can lose
// the few rows above and below the button
const CUT_STATS_HEADER: Bar = {
  left: 1063,
  top: 359,
  length: 625,
  lean: 6,
  height: 40,
};

const POSITION_BOX: Bar = {
  left: 65,
  top: 1164,
  length: 178,
  lean: 8,
  height: 42,
};

// As shares of the screenshot's width. It's 0.4 at 16:10, and less on wider screens
const MIN_HEADER = 0.2;
const MAX_HEADER = 0.6;

// How far off an edge can be, as a share of the bar's length
const EDGE_TOLERANCE = 0.02;

const HEIGHT_TOLERANCE = 0.07;
const BOX_LENGTH_TOLERANCE = 0.06;

// How far outside the bar it's checked that it ends there
const EDGE_MARGIN = 5;
const EDGE_SAMPLES = 24;
const MAX_NAVY_OUTSIDE = 0.2;

// The box with its round corners, which the rows that it's found by don't have
const BOX_OUTLINE: Bar = {
  left: 62.5,
  top: 1161,
  length: 183.5,
  lean: 7.5,
  height: 48,
};

// How far inside and outside of the outline colors are compared
const BOX_EDGE_DISTANCES = [
  0.75,
  1.5,
  2.5,
];

// Anything lighter counts the same, as the panel around the box is see-through
const BOX_OUTSIDE_RED = 130;

const BOX_EDGE_SAMPLES = [
  0.15,
  0.25,
  0.35,
  0.45,
  0.55,
  0.65,
  0.75,
  0.85,
];

// In pixels of the screenshot
const BOX_SEARCHES = [
  {
    reach: 5,
    step: 1,
  },
  {
    reach: 0.75,
    step: 0.25,
  },
];

// Gaps in an edge this long are bridged, for the noise of compressed images
const MAX_GAP = 2;

// How far the header can be from where it was before, on a 2000x1250 screenshot.
// Compression can make it look this much longer
const MAX_PAGE_DRIFT = 10;

type Bar = {
  left: number;
  top: number;
  length: number;
  lean: number;
  height: number;
};

type Run = {
  start: number;
  length: number;
};

type IsBarColor = (red: number, green: number, blue: number) => boolean;

type SearchArea = {
  left: number;
  right: number;
  top: number;
  bottom: number;
  minLength: number;
  maxLength: number;
  isBarColor: IsBarColor;
};

/** Maps positions on a 2000x1250 screenshot to this one: `left + x * scale`. */
export type Panel = {
  left: number;
  top: number;
  scale: number;
};

type BarMatch = {
  length: number;
  error: number;
  left: number;
  top: number;
};

export type StudentPageLayout = {
  info: Panel;
  stats: Panel;
};

function isNavy(red: number, green: number, blue: number) {
  return (
    red >= 15 &&
    red <= 85 &&
    green >= 45 &&
    green <= 115 &&
    blue >= 72 &&
    blue <= 168 &&
    blue - red > 18 &&
    blue - green > 9
  );
}

/** Navy in videos, whose colors are coarser than their brightness. */
function isRoughlyNavy(red: number, green: number, blue: number) {
  return (
    red >= 15 &&
    red <= 95 &&
    green >= 45 &&
    green <= 115 &&
    blue >= 65 &&
    blue <= 168 &&
    blue - red > 14 &&
    blue - green > 2
  );
}

function navyRuns(
  { width, pixels }: PixelImage,
  y: number,
  { left, right, minLength, maxLength, isBarColor }: SearchArea,
) {
  const runs: Run[] = [];
  let start = -1;
  let last = -1;

  for (let x = left; x <= right; x++) {
    const i = (y * width + x) * 4;

    if (x < right && isBarColor(pixels[i], pixels[i + 1], pixels[i + 2])) {
      start = start < 0 ? x : start;
      last = x;
      continue;
    }

    if (start < 0 || (x - last <= MAX_GAP && x < right)) {
      continue;
    }

    const length = last - start + 1;

    if (length >= minLength && length <= maxLength) {
      runs.push({
        start,
        length,
      });
    }

    start = -1;
  }

  return runs;
}

function edgeError(bar: Bar, top: Run, bottom: Run, height: number) {
  const scale = top.length / bar.length;
  const tolerance = Math.max(3, top.length * EDGE_TOLERANCE);

  const lengthError = Math.abs(bottom.length - top.length);
  const leanError = Math.abs(top.start - bottom.start - bar.lean * scale);
  const heightError = Math.abs(height - bar.height * scale);

  return lengthError > tolerance || leanError > tolerance
    ? null
    : lengthError + leanError + heightError;
}

/** The bars are on light panels, unlike navy things in the background. */
function isOutsideClear(
  { width, height, pixels }: PixelImage,
  { start, length }: Run,
  y: number,
) {
  const row = Math.max(0, Math.min(height - 1, Math.round(y)));
  let navy = 0;

  for (let sample = 0; sample < EDGE_SAMPLES; sample++) {
    const x = Math.round(start + ((sample + 0.5) / EDGE_SAMPLES) * length);
    const i = (row * width + x) * 4;

    navy += isNavy(pixels[i], pixels[i + 1], pixels[i + 2]) ? 1 : 0;
  }

  return navy <= EDGE_SAMPLES * MAX_NAVY_OUTSIDE;
}

/** The bar's edges are the only rows its text and buttons don't cut in two. */
function findBarMatches(image: PixelImage, bar: Bar, area: SearchArea) {
  const rows: Run[][] = [];
  const matches: BarMatch[] = [];

  for (let y = area.top; y < area.bottom; y++) {
    rows.push(navyRuns(image, y, area));
  }

  for (const [index, tops] of rows.entries()) {
    for (const top of tops) {
      const scale = top.length / bar.length;
      const from = Math.round(bar.height * scale * (1 - HEIGHT_TOLERANCE));
      const to = Math.round(bar.height * scale * (1 + HEIGHT_TOLERANCE));

      for (let height = from; height <= to; height++) {
        for (const bottom of rows[index + height] ?? []) {
          const error = edgeError(bar, top, bottom, height);
          const y = area.top + index;

          if (
            error !== null &&
            isOutsideClear(image, top, y - EDGE_MARGIN * scale) &&
            isOutsideClear(image, bottom, y + height + EDGE_MARGIN * scale)
          ) {
            matches.push({
              length: Math.max(top.length, bottom.length),
              error,
              left: top.start,
              top: y,
            });
          }
        }
      }
    }
  }

  return matches;
}

function findHeader(
  image: PixelImage,
  bar: Bar,
  area: SearchArea,
): Panel | null {
  const matches = findBarMatches(image, bar, area);

  // The rows with a button in them are shorter, and match each other too
  const longest = Math.max(...matches.map(({ length }) => length));

  const best = matches
    .filter(({ length }) => length >= longest * (1 - EDGE_TOLERANCE))
    .sort((a, b) => a.error - b.error)
    .at(0);

  if (!best) {
    return null;
  }

  // Compression shortens the bar's edges, but can also blend the button into them
  const scale = (bar === CUT_STATS_HEADER ? best.length : longest) / bar.length;

  return {
    scale,
    left: best.left - bar.left * scale,
    top: best.top - bar.top * scale,
  };
}

function redAt({ width, height, pixels }: PixelImage, x: number, y: number) {
  const left = Math.max(0, Math.min(width - 2, Math.floor(x - 0.5)));
  const top = Math.max(0, Math.min(height - 2, Math.floor(y - 0.5)));
  const right = Math.max(0, Math.min(1, x - 0.5 - left));
  const bottom = Math.max(0, Math.min(1, y - 0.5 - top));
  const i = (top * width + left) * 4;
  const below = i + width * 4;

  return (
    (pixels[i] * (1 - right) + pixels[i + 4] * right) * (1 - bottom) +
    (pixels[below] * (1 - right) + pixels[below + 4] * right) * bottom
  );
}

function boxContrast(image: PixelImage, panel: Panel) {
  const { length, height, lean } = BOX_OUTLINE;

  function redIn(x: number, y: number) {
    const red = redAt(
      image,
      panel.left + (BOX_OUTLINE.left + x - (lean * y) / height) * panel.scale,
      panel.top + (BOX_OUTLINE.top + y) * panel.scale,
    );

    return Math.min(BOX_OUTSIDE_RED, red);
  }

  let contrast = 0;

  for (const share of BOX_EDGE_SAMPLES) {
    const x = length * share;
    const y = height * share;

    for (const distance of BOX_EDGE_DISTANCES) {
      contrast +=
        redIn(x, -distance) -
        redIn(x, distance) +
        redIn(x, height + distance) -
        redIn(x, height - distance) +
        redIn(-distance, y) -
        redIn(distance, y) +
        redIn(length + distance, y) -
        redIn(length - distance, y);
    }
  }

  return contrast;
}

function clearest(image: PixelImage, panels: Panel[]) {
  let best = panels[0];
  let bestContrast = Number.NEGATIVE_INFINITY;

  for (const panel of panels) {
    const contrast = boxContrast(image, panel);

    if (contrast > bestContrast) {
      best = panel;
      bestContrast = contrast;
    }
  }

  return best;
}

function findInfo(
  image: PixelImage,
  area: SearchArea,
  scale: number,
): Panel | null {
  const matches = findBarMatches(image, POSITION_BOX, area);

  if (matches.length === 0) {
    return null;
  }

  let info = clearest(
    image,
    matches.map(({ left, top }) => ({
      scale,
      left: left - POSITION_BOX.left * scale,
      top: top - POSITION_BOX.top * scale,
    })),
  );

  for (const { reach, step } of BOX_SEARCHES) {
    const nearby: Panel[] = [];

    for (let y = -reach; y <= reach; y += step) {
      for (let x = -reach; x <= reach; x += step) {
        nearby.push({
          scale,
          left: info.left + x,
          top: info.top + y,
        });
      }
    }

    info = clearest(image, nearby);
  }

  return info;
}

function findStats(image: PixelImage, header: Bar) {
  const { width, height } = image;
  const headerShare = header.length / STATS_HEADER.length;

  return findHeader(image, header, {
    left: Math.round(width * 0.3),
    right: width,
    top: Math.round(height * 0.1),
    bottom: Math.round(height * 0.6),
    minLength: width * MIN_HEADER * headerShare,
    maxLength: width * MAX_HEADER * headerShare,
    isBarColor: isNavy,
  });
}

function findPanels(
  image: PixelImage,
  stats: Panel | null,
): StudentPageLayout | null {
  if (!stats) {
    return null;
  }

  const { width, height } = image;
  const { scale } = stats;
  const boxLength = POSITION_BOX.length * scale;

  const boxArea = {
    left: 0,
    right: Math.round(width * 0.5),
    top: Math.round(height * 0.6),
    bottom: height,
    minLength: boxLength * (1 - BOX_LENGTH_TOLERANCE),
    maxLength: boxLength * (1 + BOX_LENGTH_TOLERANCE),
  };

  const info =
    findInfo(
      image,
      {
        ...boxArea,
        isBarColor: isNavy,
      },
      scale,
    ) ??
    findInfo(
      image,
      {
        ...boxArea,
        isBarColor: isRoughlyNavy,
      },
      scale,
    );

  return (
    info && {
      stats,
      info,
    }
  );
}

function isSamePlace(a: Panel, b: Panel) {
  const maxDrift = MAX_PAGE_DRIFT * b.scale;

  return [
    STATS_HEADER.left,
    STATS_HEADER.left + STATS_HEADER.length,
  ].every(
    (x) =>
      Math.abs(a.left + x * a.scale - b.left - x * b.scale) <= maxDrift &&
      Math.abs(
        a.top + STATS_HEADER.top * a.scale - b.top - STATS_HEADER.top * b.scale,
      ) <= maxDrift,
  );
}

/**
 * `known` is the page of another image of the same size. The small box can be too
 * blurry in some frames, but when the header is in the same place, so is the box.
 */
export function findStudentPage(
  image: PixelImage,
  known?: StudentPageLayout | null,
) {
  const stats = findStats(image, STATS_HEADER);
  const found = findPanels(image, stats);

  if (found) {
    return found;
  }

  const cutStats = findStats(image, CUT_STATS_HEADER);
  const foundCut = findPanels(image, cutStats);

  if (foundCut || !known) {
    return foundCut;
  }

  const isKnownPage = [
    stats,
    cutStats,
  ].some((panel) => panel !== null && isSamePlace(panel, known.stats));

  return isKnownPage ? known : null;
}
