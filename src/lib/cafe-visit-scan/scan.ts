import type {
  CafeVisitScreenshotScan,
  PixelImage,
  PortraitTemplates,
  Region,
  ScannedVisitor,
} from "@/lib/cafe-visit-scan/types";
import { PORTRAIT_LEAN } from "@/lib/cafe-visit-scan/types";
import { MAX_VISITORS } from "@/lib/cafe-visits/cafes";
import { matchPortrait } from "@/lib/pvp/portrait-match";

// The Visiting Student List shows up to five portraits in a row, each with a
// pink outline, or a grayish teal one when the student isn't owned. The
// outline's top and bottom edges are found as runs of those colors in a row of
// pixels, which needs no knowledge of the screenshot's size.
// Sizes below are shares of a portrait's height, from the top edge to the
// bottom edge of its outline (122 pixels on a 2000x1250 screenshot)

// The outline of a student who isn't owned, and how far each channel can be off
const UNOWNED_OUTLINE = [
  127,
  165,
  176,
];

const UNOWNED_TOLERANCE = 16;

// Gaps in an edge this long are bridged, for blur and the JPEG's noise
const MAX_GAP = 2;

// How long a top edge is at least, as a share of the screenshot's width
const MIN_EDGE = 0.012;

// The portraits are about 1.53 edges apart, and their edges are of one length
const MIN_PITCH = 1.35;
const MAX_PITCH = 1.75;
const LENGTH_TOLERANCE = 0.2;

// Where the bottom edge is looked for, in edge lengths below the top edge
const BOTTOM_FROM = 0.85;
const BOTTOM_TO = 1.3;
const MIN_BOTTOM_COVERAGE = 0.5;
const MAX_TRIED_ROWS = 40;

// The artwork the PVP icon templates show, relative to the middle of the top
// edge. The bond rank's heart covers the bottom right of it
const PORTRAIT_X = -0.05;
const PORTRAIT_Y = 0.54;
const PORTRAIT_WIDTH = 1.15;
const HEART_U = 0.74;
const HEART_V = 0.58;

// The outline's width at half its height
const CARD_WIDTH = 1.03;

// Distances (RGB root mean square) of a portrait from its student's icon: the
// samples read up to 26, with the runner-up at 28 or more
const MAX_GUESS_DISTANCE = 45;
const MAX_CERTAIN_DISTANCE = 30;
const MIN_CERTAIN_MARGIN = 0.12;

type Span = {
  start: number;
  end: number;
};

type Box = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

type CardRowCandidate = {
  y: number;
  edges: Span[];
};

type CardRow = {
  edges: Span[];
  top: number;
  height: number;
};

function isPink(pixels: PixelImage["pixels"], offset: number) {
  const red = pixels[offset];
  const green = pixels[offset + 1];
  const blue = pixels[offset + 2];

  return red > 200 && blue > 150 && red - green > 60 && blue - green > 20;
}

function isUnownedOutline(pixels: PixelImage["pixels"], offset: number) {
  return UNOWNED_OUTLINE.every(
    (value, channel) =>
      Math.abs(pixels[offset + channel] - value) <= UNOWNED_TOLERANCE,
  );
}

function isOutline(pixels: PixelImage["pixels"], offset: number) {
  return isPink(pixels, offset) || isUnownedOutline(pixels, offset);
}

function median(values: number[]) {
  const sorted = [
    ...values,
  ].sort((a, b) => a - b);

  return sorted[Math.floor(sorted.length / 2)];
}

function outlineRuns(
  { width, pixels }: PixelImage,
  y: number,
  minLength: number,
) {
  const runs: Span[] = [];
  let start = -1;
  let last = -1;

  for (let x = 0; x <= width; x++) {
    if (x < width && isOutline(pixels, (y * width + x) * 4)) {
      start = start < 0 ? x : start;
      last = x;
      continue;
    }

    if (start >= 0 && (x - last > MAX_GAP || x === width)) {
      if (last - start + 1 >= minLength) {
        runs.push({
          start,
          end: last,
        });
      }

      start = -1;
    }
  }

  return runs;
}

function spanLength({ start, end }: Span) {
  return end - start + 1;
}

function longestChain(runs: Span[]) {
  let longest: Span[] = [];

  for (const [index, first] of runs.entries()) {
    const length = spanLength(first);
    const chain = [
      first,
    ];

    for (const run of runs.slice(index + 1)) {
      const previous = chain[chain.length - 1];
      const pitch = run.start - previous.start;

      if (
        chain.length < MAX_VISITORS &&
        Math.abs(spanLength(run) - length) <= length * LENGTH_TOLERANCE &&
        pitch >= length * MIN_PITCH &&
        pitch <= length * MAX_PITCH
      ) {
        chain.push(run);
      }
    }

    if (chain.length > longest.length) {
      longest = chain;
    }
  }

  return longest;
}

function totalLength(spans: Span[]) {
  return spans.reduce((total, span) => total + spanLength(span), 0);
}

function bottomCoverage(
  { width, pixels }: PixelImage,
  edges: Span[],
  y: number,
  height: number,
) {
  const shift = Math.round(PORTRAIT_LEAN * height);
  let count = 0;

  for (const { start, end } of edges) {
    for (let x = Math.max(0, start - shift); x <= end - shift; x++) {
      count += isOutline(pixels, (y * width + x) * 4) ? 1 : 0;
    }
  }

  return count;
}

function findBottom(image: PixelImage, edges: Span[], top: number) {
  const length = median(edges.map(spanLength));
  const last = Math.min(image.height - 1, top + Math.round(length * BOTTOM_TO));

  let bottom = -1;
  let coverage = 0;

  for (let y = top + Math.round(length * BOTTOM_FROM); y <= last; y++) {
    const count = bottomCoverage(image, edges, y, y - top);

    if (count > coverage) {
      coverage = count;
      bottom = y;
    }
  }

  return coverage >= totalLength(edges) * MIN_BOTTOM_COVERAGE ? bottom : -1;
}

function findCardRow(image: PixelImage): CardRow | null {
  const minLength = Math.max(12, Math.round(image.width * MIN_EDGE));
  const rows: CardRowCandidate[] = [];

  for (
    let y = Math.round(image.height * 0.15);
    y < Math.round(image.height * 0.85);
    y++
  ) {
    const edges = longestChain(outlineRuns(image, y, minLength));

    if (edges.length > 0) {
      rows.push({
        y,
        edges,
      });
    }
  }

  rows.sort((a, b) => b.edges.length - a.edges.length || a.y - b.y);

  // The bottom edges can make the longest row too, so a row only counts with
  // other edges below it
  for (const { y, edges } of rows.slice(0, MAX_TRIED_ROWS)) {
    const bottom = findBottom(image, edges, y);

    if (bottom >= 0) {
      return {
        edges,
        top: y,
        height: bottom - y,
      };
    }
  }

  return null;
}

function regionOf({ width, height }: PixelImage, box: Box): Region {
  const left = Math.max(0, box.left);
  const top = Math.max(0, box.top);

  return {
    left: left / width,
    top: top / height,
    width: (Math.min(width, box.right) - left) / width,
    height: (Math.min(height, box.bottom) - top) / height,
  };
}

function readVisitor(
  image: PixelImage,
  templates: PortraitTemplates,
  row: CardRow,
  edge: Span,
): ScannedVisitor {
  const middle = (edge.start + edge.end) / 2;

  const { distances, best, margin } = matchPortrait(
    image,
    templates,
    {
      x: middle + PORTRAIT_X * row.height,
      y: row.top + PORTRAIT_Y * row.height,
      width: PORTRAIT_WIDTH * row.height,
    },
    {
      covered: (u, v) => u > HEART_U && v > HEART_V,
    },
  );

  const guessed = best >= 0 && distances[best] <= MAX_GUESS_DISTANCE;

  // The box at half the portrait's height, which the lightbox leans
  const halfway = middle - (PORTRAIT_LEAN * row.height) / 2;
  const halfWidth = (CARD_WIDTH * row.height) / 2;

  return {
    studentId: guessed ? templates.ids[best] : null,
    uncertain:
      !guessed ||
      distances[best] > MAX_CERTAIN_DISTANCE ||
      margin < MIN_CERTAIN_MARGIN,
    region: regionOf(image, {
      left: Math.round(halfway - halfWidth),
      right: Math.round(halfway + halfWidth),
      top: row.top,
      bottom: row.top + row.height,
    }),
  };
}

export function scanCafeVisitScreenshot(
  image: PixelImage,
  templates: PortraitTemplates,
): CafeVisitScreenshotScan | null {
  const row = findCardRow(image);

  if (!row) {
    return null;
  }

  const visitors = row.edges.map((edge) =>
    readVisitor(image, templates, row, edge),
  );

  // Other screens can have edges like these too, but none of their portraits
  // match a student
  if (visitors.every(({ studentId }) => studentId === null)) {
    return null;
  }

  return {
    visitors,
  };
}
