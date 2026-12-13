import {
  PVP_ICON_SAMPLE_COUNT,
  PVP_ICON_TEMPLATE_BYTES,
  PVP_ICON_TEMPLATE_HEIGHT,
  PVP_ICON_TEMPLATE_WIDTH,
  pvpIconSamplePoints,
} from "@/lib/pvp/icon-match";
import type { RecruitmentKind } from "@/lib/recruitment";
import type {
  PixelImage,
  RecruitmentScreenshotScan,
  Region,
  ScannedCard,
  StudentTemplates,
} from "@/lib/recruitment-scan/types";

// Sizes are in pixels of a 2000 pixel wide 16:10 screenshot, where the cards
// are `CARD_PITCH` apart, and are scaled to the screenshot's own card pitch.
// Places on a card are relative to the middle of its stars
const CARD_PITCH = 257;
const STAR_WIDTH = 30;

// In star widths: how far apart a card's stars are, and where the strip they're
// on is looked for, which is past the outer stars of a 3★ card
const STAR_PITCH = 1.21;

const STRIP_REACHES = [
  2.2,
  2.8,
];

const MAX_CARDS = 10;

// The rows of cards are this far apart, and sit around the screen's middle:
// the middle column's stars are at `GRID_X` from it, the rows' at `GRID_ROWS`
const ROW_PITCH = 338;
const GRID_X = -31;

const GRID_ROWS = [
  -154,
  184,
];

// A student who was recruited before shows as what the copy turns into, by
// turns with the card: Eligma or Elephs, and how many ("x10") where the stars
// would be. The number is looked for in this box and is about this tall
const REWARD_LEFT = -45;
const REWARD_RIGHT = 115;
const REWARD_REACH = 32;
const REWARD_HEIGHT = 34;

// The widths of its "x" and of each digit after it, and how much it leans
const REWARD_X_WIDTH = 15;
const REWARD_DIGIT_WIDTH = 34;
const REWARD_SLANT = 0.2;

// How dark the number is, at most, as a brightness out of 255
const REWARD_INK = 110;
const MAX_COLUMNS = 5;

// How far the cards' pitch can be from what a star's width says, and how many
// pitches are tried on each side of it
const PITCH_REACH = 0.07;
const PITCH_STEPS = 14;

// How much of the middle of a star's place a star covers, at least
const STAR_COVERAGE = 0.55;
const STAR_SIZE_TOLERANCE = 0.2;

// The student's icon behind a card's frame, which hides its sides
const PORTRAIT_X = 22;
const PORTRAIT_Y = -115;
const PORTRAIT_WIDTH = 245;

// The "Pick Up!" label, and the "New" line above it
const LABEL_LEFT = -74;
const LABEL_RIGHT = 46;

const LABEL_ROWS = [
  {
    top: -198,
    bottom: -160,
    density: 0.05,
  },
  // Only when "Pick Up!" is the first line. "1st Time!" reaches 0.04 here
  {
    top: -234,
    bottom: -198,
    density: 0.07,
  },
];

// The card itself around its place on the grid: a parallelogram, of which
// this is the box at half its height (`CARD_LEAN` in the types is its lean)
const CARD_CENTER_X = 20;
const CARD_WIDTH = 203;
const CARD_TOP = -221;
const CARD_BOTTOM = 26;

// The part of the portrait that's compared between screenshots
const SIGNATURE_GRID = 6;
const SIGNATURE_SPAN = 110;
const SIGNATURE_Y = -125;

// The charge bar: a gray track that fills up in the banner type's color, with
// labels at 100 and 200. Its length is from 0 to the middle of the 100 label
const BAR_HALF_LENGTH = 178;

// The fill's length by charge, as fractions of that length. Measured at
// charges of 8, 9 and 40, so it's only good for checking a reading
const FILL_START = 0.021;
const FILL_PER_CHARGE = 0.0109;

// How far apart the fill and the track can be where they meet, which image
// compression blurs, as a fraction of the screenshot's width
const BAR_SEAM = 0.003;
const TRACK_GRAY = 212;
const TRACK_TOLERANCE = 8;
const COLOR_TOLERANCE = 48;

const BAR_COLORS: Record<RecruitmentKind, BarColors> = {
  permanent: {
    fill: [
      101,
      226,
      255,
    ],
    bubble: [
      16,
      184,
      240,
    ],
  },
  limited: {
    fill: [
      255,
      138,
      229,
    ],
    bubble: [
      252,
      84,
      218,
    ],
  },
};

// The bubble above the bar that says the charge
const BUBBLE_TOP = -64;
const BUBBLE_BOTTOM = -12;

// The Recruitment Mileage's dark blue box
const MILEAGE_TOP = -250;
const MILEAGE_BOTTOM = -140;

const MILEAGE_COLOR = [
  40,
  88,
  126,
];

const MILEAGE_MIN_WIDTH = 90;

// The pick-up student's icon above the bar's end, relative to the 200 label
const BANNER_X = -5;
const BANNER_Y = -87;
const BANNER_WIDTH = 106;

// How unlike a student's icon a portrait can be, as the difference per color
// channel. Cards of 3★ students are tinted and reach 23; others are over 30
const MAX_PORTRAIT_DISTANCE = 28;
const MIN_PORTRAIT_MARGIN = 0.08;

// A pick-up's label and shine cover part of its portrait, which reads up to 35
// then, with the next student at 45 or more
const MAX_COVERED_DISTANCE = 38;
const MIN_COVERED_MARGIN = 0.2;

// A card that reads as the banner's student this closely is that student
const BANNER_PREFERENCE = 5;

const SAMPLE_POINTS = pvpIconSamplePoints().map(({ u, v }) => ({
  u:
    (Math.round(u * (PVP_ICON_TEMPLATE_WIDTH - 1)) + 0.5) /
    PVP_ICON_TEMPLATE_WIDTH,
  v:
    (Math.round(v * (PVP_ICON_TEMPLATE_HEIGHT - 1)) + 0.5) /
    PVP_ICON_TEMPLATE_HEIGHT,
}));

type BarColors = {
  fill: number[];
  bubble: number[];
};

/** A stretch of columns: of a glyph, or of the charge bar in a row. */
type Span = {
  start: number;
  end: number;
};

/** The charge bar as one row of the screenshot shows it. */
type BarRow = {
  start: number;
  labelStart: number;
  labelEnd: number;
  middle: number;
  end: number;
};

type Star = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type Box = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

type StarGroup = {
  x: number;
  y: number;
};

type CardPlace = {
  x: number;
  y: number;
  stars: number;
  /** Whether the card shows Eligma or Elephs, not the student */
  reward: boolean;
  /** Whether those are the Elephs of the banner's pick-up student */
  pickupReward: boolean;
};

type StudentMatch = {
  /** Null when no student is clearly the closest */
  studentId: string | null;
  /** Each 3★ student's distance, by index into the templates */
  distances: Float32Array;
};

type ChargeBar = {
  /** Where the charge is 0 and 100 */
  start: number;
  middle: number;
  y: number;
  kind: RecruitmentKind | null;
  // The lowest and highest charge that fills the bar as far as it's filled
  chargeRange: [
    number,
    number,
  ];
};

function colorDistance(
  pixels: PixelImage["pixels"],
  offset: number,
  color: number[],
) {
  return Math.hypot(
    pixels[offset] - color[0],
    pixels[offset + 1] - color[1],
    pixels[offset + 2] - color[2],
  );
}

function brightness(pixels: PixelImage["pixels"], offset: number) {
  return (
    pixels[offset] * 0.3 + pixels[offset + 1] * 0.59 + pixels[offset + 2] * 0.11
  );
}

function isStarColor(pixels: PixelImage["pixels"], offset: number) {
  const r = pixels[offset];
  const b = pixels[offset + 2];

  return r > 215 && pixels[offset + 1] > 160 && b < 200 && r - b > 55;
}

/** Yellow, star-sized blobs on a dark strip. */
function findStars({ width, height, pixels }: PixelImage) {
  const minSize = Math.max(8, width * 0.006);
  const maxSize = width * 0.035;
  const maxArea = maxSize * maxSize;

  const seen = new Uint8Array(width * height);

  function isStar(i: number) {
    return isStarColor(pixels, i * 4);
  }

  const stars: Star[] = [];
  const stack: number[] = [];

  for (let start = 0; start < width * height; start++) {
    if (seen[start] || !isStar(start)) {
      continue;
    }

    let left = width;
    let right = 0;
    let top = height;
    let bottom = 0;
    let area = 0;

    seen[start] = 1;
    stack.push(start);

    for (let i = stack.pop(); i !== undefined; i = stack.pop()) {
      const x = i % width;
      const y = (i - x) / width;

      area++;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);

      const neighbors = [
        x > 0 ? i - 1 : -1,
        x < width - 1 ? i + 1 : -1,
        i - width,
        i + width,
      ];

      for (const neighbor of neighbors) {
        if (
          neighbor >= 0 &&
          neighbor < seen.length &&
          !seen[neighbor] &&
          isStar(neighbor)
        ) {
          seen[neighbor] = 1;
          stack.push(neighbor);
        }
      }
    }

    const starWidth = right - left + 1;
    const starHeight = bottom - top + 1;
    const fill = area / (starWidth * starHeight);

    if (
      area > maxArea ||
      starWidth < minSize ||
      starWidth > maxSize ||
      starWidth / starHeight < 0.9 ||
      starWidth / starHeight > 1.2 ||
      fill < 0.44 ||
      fill > 0.62
    ) {
      continue;
    }

    stars.push({
      x: (left + right) / 2,
      y: (top + bottom) / 2,
      width: starWidth,
      height: starHeight,
    });
  }

  return stars;
}

/** Whether the dark strip that holds a card's stars is on both sides of them. */
function isOnStrip(
  { width, pixels }: PixelImage,
  group: StarGroup,
  size: number,
) {
  let dark = 0;

  for (const reach of STRIP_REACHES) {
    for (const side of [
      -1,
      1,
    ]) {
      const x = Math.round(group.x + side * reach * size);

      if (x < 0 || x >= width) {
        continue;
      }

      const o = (Math.round(group.y) * width + x) * 4;

      if (brightness(pixels, o) < 185) {
        dark++;
      }
    }
  }

  return dark === STRIP_REACHES.length * 2;
}

/** How much of the middle of a star's place is a star's color. */
function starCoverage(
  { width, height, pixels }: PixelImage,
  centerX: number,
  centerY: number,
  size: number,
) {
  const left = Math.round(centerX - size * 0.25);
  const right = Math.round(centerX + size * 0.25);
  const top = Math.round(centerY - size * 0.3);
  const bottom = Math.round(centerY + size * 0.3);

  if (left < 0 || top < 0 || right >= width || bottom >= height) {
    return 0;
  }

  let count = 0;

  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const o = (y * width + x) * 4;

      // The shine that passes over a 3★ card turns its stars nearly white.
      // The shine itself, on the strip, has much less green
      if (isStarColor(pixels, o) || (pixels[o] > 230 && pixels[o + 1] > 215)) {
        count++;
      }
    }
  }

  return count / ((right - left + 1) * (bottom - top + 1));
}

/**
 * How many stars a card has, by where they are: they're centered, so a card's
 * outer stars are in different places for each count.
 */
function countStars(image: PixelImage, x: number, y: number, size: number) {
  const pitch = size * STAR_PITCH;

  function has(offset: number) {
    return starCoverage(image, x + offset * pitch, y, size) >= STAR_COVERAGE;
  }

  if (has(-1) && has(1)) {
    return 3;
  }

  if (has(-0.5) && has(0.5)) {
    return 2;
  }

  return has(0) ? 1 : 0;
}

function median(values: number[]) {
  const sorted = [
    ...values,
  ].sort((a, b) => a - b);

  return sorted[Math.floor(sorted.length / 2)];
}

/**
 * Reads the number of Eligma or Elephs on a card that shows those: dark text
 * where a card's stars are otherwise. The student's rarity decides the number:
 * 1 for 1★, 5 Elephs or 10 Eligma for 2★, and 30 Elephs or 50 Eligma for 3★, or
 * 100 Elephs for the banner's pick-up student (50 Eligma, like any 3★).
 *
 * Returns 1 for "x1", 2 for "x5" and "x10", 2.5 for "x30" and "x50", and 3 for
 * "x100". Null when the place has no such card.
 */
function readReward(
  { width, height, pixels }: PixelImage,
  x: number,
  y: number,
  scale: number,
): number | null {
  const left = Math.max(0, Math.round(x + REWARD_LEFT * scale));
  const right = Math.min(width - 1, Math.round(x + REWARD_RIGHT * scale));
  const top = Math.max(0, Math.round(y - REWARD_REACH * scale));
  const bottom = Math.min(height - 1, Math.round(y + REWARD_REACH * scale));

  function isInk(column: number, row: number) {
    const o = (row * width + column) * 4;

    return brightness(pixels, o) < REWARD_INK;
  }

  // The rows of the text have more than the odd dark pixel of the icon above
  const minInk = Math.max(2, Math.round(4 * scale));
  let textTop = -1;
  let textBottom = -1;
  let start = -1;

  for (let row = top; row <= bottom + 1; row++) {
    let ink = 0;

    for (let column = left; row <= bottom && column <= right; column++) {
      if (isInk(column, row)) {
        ink++;
      }
    }

    if (ink >= minInk) {
      start = start < 0 ? row : start;
      continue;
    }

    if (start >= 0 && row - start > textBottom - textTop + 1) {
      textTop = start;
      textBottom = row - 1;
    }

    start = -1;
  }

  const textHeight = (textBottom - textTop + 1) / scale;

  // Text of the number's size, with room left around it
  if (
    textTop < 0 ||
    textTop === top ||
    textBottom === bottom ||
    Math.abs(textHeight / REWARD_HEIGHT - 1) > 0.35
  ) {
    return null;
  }

  let textLeft = -1;
  let textRight = -1;

  for (let column = left; column <= right; column++) {
    let ink = 0;

    for (let row = textTop; row <= textBottom; row++) {
      if (isInk(column, row)) {
        ink++;
      }
    }

    if (ink >= 2) {
      textLeft = textLeft < 0 ? column : textLeft;
      textRight = column;
    }
  }

  if ((textRight - textLeft + 1) / scale < REWARD_HEIGHT) {
    return null;
  }

  // Upright, the characters have empty columns between them
  const textHeightPixels = textBottom - textTop + 1;

  function lean(row: number) {
    return Math.round((textBottom - row) * REWARD_SLANT);
  }

  const columns = textRight - textLeft + 1 + lean(textTop);

  function inkAt(column: number, row: number) {
    const x = textLeft + column + lean(row) - lean(textTop);

    return x >= left && x <= right && isInk(x, row);
  }

  const glyphs: Span[] = [];

  for (let column = 0; column < columns; column++) {
    let ink = false;

    for (let row = textTop; row <= textBottom && !ink; row++) {
      ink = inkAt(column, row);
    }

    if (!ink) {
      continue;
    }

    const glyph = glyphs.at(-1);

    if (glyph && glyph.end === column - 1) {
      glyph.end = column;
    } else {
      glyphs.push({
        start: column,
        end: column,
      });
    }
  }

  // The text's width says how many digits follow the "x", also when blurred
  // characters run into each other
  const digits = Math.round(
    ((textRight - textLeft + 1) / scale - REWARD_X_WIDTH) / REWARD_DIGIT_WIDTH,
  );

  if (digits < 1 || digits > 3) {
    return null;
  }

  if (digits === 3) {
    return 3;
  }

  // Only a "1" has a line from its top to its bottom: "x1" and "x10" start
  // with one, "x5", "x30" and "x50" don't
  const advance = REWARD_DIGIT_WIDTH * scale;

  const first =
    glyphs.length === digits + 1
      ? glyphs[1]
      : {
          start: columns - digits * advance,
          end: columns - (digits - 0.85) * advance,
        };

  let longest = 0;

  for (
    let column = Math.round(first.start);
    column <= Math.round(first.end);
    column++
  ) {
    let run = 0;

    for (let row = textTop; row <= textBottom; row++) {
      run = inkAt(column, row) || inkAt(column + 1, row) ? run + 1 : 0;
      longest = Math.max(longest, run);
    }
  }

  const startsWithOne = longest >= textHeightPixels * 0.85;

  if (digits === 1) {
    return startsWithOne ? 1 : 2;
  }

  return startsWithOne ? 2 : 2.5;
}

/**
 * Where the cards' stars are: the columns of the grid, the rows, and the size
 * of a star. From the stars that can be made out, since those a shine passes
 * over aren't found by their shape.
 */
function findGrid(image: PixelImage, barScale: number) {
  // Yellow specks elsewhere, like in an Eleph's icon, aren't the size the
  // charge bar says the stars are
  const expected = STAR_WIDTH * barScale;

  const found = findStars(image).filter(
    (star) => Math.abs(star.width / expected - 1) <= STAR_SIZE_TOLERANCE,
  );

  if (found.length === 0) {
    return null;
  }

  // Other things that look like stars aren't the size that most are
  const size = median(found.map((star) => star.width));

  const stars = found.filter(
    (star) => Math.abs(star.width - size) <= size * 0.2,
  );

  const starRows: StarGroup[][] = [];

  for (const star of stars.sort((a, b) => a.y - b.y)) {
    const row = starRows.at(-1);

    if (row && Math.abs(star.y - row[0].y) < size * 0.5) {
      row.push(star);
    } else {
      starRows.push([
        star,
      ]);
    }
  }

  // The stars of the cards that no shine is on, which are all found
  const groupRows = starRows
    .map((row) => {
      const groups: StarGroup[][] = [];

      for (const star of row.sort((a, b) => a.x - b.x)) {
        const group = groups.at(-1);
        const last = group?.at(-1);

        if (group && last && star.x - last.x < size * 1.7) {
          group.push(star);
        } else {
          groups.push([
            star,
          ]);
        }
      }

      return groups
        .map((group) => ({
          x: (group[0].x + (group.at(-1) as StarGroup).x) / 2,
          y: group.reduce((sum, star) => sum + star.y, 0) / group.length,
        }))
        .filter((group) => isOnStrip(image, group, size));
    })
    .filter((groups) => groups.length > 0);

  const groups = groupRows.flat();

  if (groups.length === 0) {
    return null;
  }

  // The pitch is more exact than a star's width, when a row has several cards
  const rough = (size / STAR_WIDTH) * CARD_PITCH;

  const adjacent = groupRows.flatMap((row) =>
    row
      .slice(1)
      .map((group, index) => group.x - row[index].x)
      .filter((distance) => Math.abs(distance / rough - 1) < 0.15),
  );

  // The grid at a pitch, counted from the card that most others line up with
  function gridAt(pitch: number) {
    function columnOf(group: StarGroup, origin: StarGroup) {
      return (group.x - origin.x) / pitch;
    }

    function aligned(origin: StarGroup) {
      return groups.filter((group) => {
        const column = columnOf(group, origin);
        return Math.abs(column - Math.round(column)) < 0.12;
      });
    }

    const origin = groups.reduce((best, group) =>
      aligned(group).length > aligned(best).length ? group : best,
    );

    const places = aligned(origin).map((group) =>
      Math.round(columnOf(group, origin)),
    );

    let first = Math.min(...places);
    let last = Math.max(...places);

    // A row has up to five cards, around the middle of the screen
    while (last - first + 1 < MAX_COLUMNS) {
      const middle = origin.x + ((first + last) / 2) * pitch;

      if (middle > image.width / 2) {
        first--;
      } else {
        last++;
      }
    }

    const scale = pitch / CARD_PITCH;
    const rows = groupRows.map((row) => median(row.map((group) => group.y)));

    // A row whose cards show no stars is as far from the other as rows are
    if (rows.length === 1) {
      const other =
        rows[0] < image.height / 2
          ? rows[0] + ROW_PITCH * scale
          : rows[0] - ROW_PITCH * scale;

      rows.push(other);
    }

    return {
      columns: Array.from(
        {
          length: last - first + 1,
        },
        (_, index) => origin.x + (first + index) * pitch,
      ),
      rows,
      size,
      scale,
    };
  }

  if (adjacent.length > 0) {
    return gridAt(median(adjacent));
  }

  // With no two cards next to each other to measure, a star's width only says
  // the pitch roughly: it's the one that puts the most stars on the grid
  let best = gridAt(rough);
  let bestStars = -1;

  for (let step = 0; step <= PITCH_STEPS * 2; step++) {
    // Nearest to the rough pitch first, which wins a tie
    const offset = (step % 2 === 0 ? 1 : -1) * Math.ceil(step / 2);
    const grid = gridAt(rough * (1 + (offset * PITCH_REACH) / PITCH_STEPS));
    let stars = 0;

    for (const y of grid.rows) {
      for (const x of grid.columns) {
        stars += countStars(image, x, y, size);
      }
    }

    if (stars > bestStars) {
      best = grid;
      bestStars = stars;
    }
  }

  return best;
}

/** Where the game puts the grid: around the middle of the screen. */
function centeredGrid(image: PixelImage, scale: number) {
  return {
    columns: Array.from(
      {
        length: MAX_COLUMNS,
      },
      (_, index) =>
        image.width / 2 +
        (GRID_X + (index - (MAX_COLUMNS - 1) / 2) * CARD_PITCH) * scale,
    ),
    rows: GRID_ROWS.map((y) => image.height / 2 + y * scale),
    size: STAR_WIDTH * scale,
    scale,
  };
}

/**
 * The cards in the order they were recruited, and the scale they're drawn at.
 * Without a star to go by, the grid is where the game puts it: around the
 * middle of the screen, at the scale of the charge bar.
 */
function findCards(image: PixelImage, barScale: number) {
  const grid = findGrid(image, barScale) ?? centeredGrid(image, barScale);

  const cards: CardPlace[] = [];

  for (const y of grid.rows) {
    for (const x of grid.columns) {
      const stars = countStars(image, x, y, grid.size);
      const reward = stars > 0 ? null : readReward(image, x, y, grid.scale);

      if (stars > 0) {
        cards.push({
          x,
          y,
          stars,
          reward: false,
          pickupReward: false,
        });
      } else if (reward !== null) {
        cards.push({
          x,
          y,
          stars: reward > 2 ? 3 : reward,
          reward: true,
          pickupReward: reward === 3,
        });
      }
    }
  }

  if (cards.length === 0 || cards.length > MAX_CARDS) {
    return null;
  }

  return {
    cards,
    scale: grid.scale,
  };
}

/** How much of a box is the outline of cream-colored text. */
function textDensity(
  { width, height, pixels }: PixelImage,
  left: number,
  top: number,
  right: number,
  bottom: number,
  scale: number,
) {
  const reaches = [
    Math.max(1, Math.round(3 * scale)),
    Math.max(2, Math.round(4 * scale)),
  ];

  function isCream(x: number, y: number) {
    if (x < 0 || x >= width) {
      return false;
    }

    const o = (y * width + x) * 4;
    return pixels[o] > 238 && pixels[o + 1] > 232 && pixels[o + 2] > 205;
  }

  let outlined = 0;
  let total = 0;

  for (let y = Math.max(0, top); y < Math.min(height, bottom); y++) {
    for (let x = Math.max(0, left); x < Math.min(width, right); x++) {
      const o = (y * width + x) * 4;
      total++;

      if (Math.max(pixels[o], pixels[o + 1], pixels[o + 2]) >= 135) {
        continue;
      }

      if (
        reaches.some((reach) => isCream(x - reach, y) || isCream(x + reach, y))
      ) {
        outlined++;
      }
    }
  }

  return total > 0 ? outlined / total : 0;
}

function hasPickupLabel(image: PixelImage, card: CardPlace, scale: number) {
  return LABEL_ROWS.some(
    ({ top, bottom, density }) =>
      textDensity(
        image,
        Math.round(card.x + LABEL_LEFT * scale),
        Math.round(card.y + top * scale),
        Math.round(card.x + LABEL_RIGHT * scale),
        Math.round(card.y + bottom * scale),
        scale,
      ) >= density,
  );
}

/** The average color of a square of the image. */
function sampleSquare(
  { width, height, pixels }: PixelImage,
  x: number,
  y: number,
  size: number,
  output: Float32Array,
  offset: number,
) {
  const left = Math.max(0, Math.round(x - size / 2));
  const top = Math.max(0, Math.round(y - size / 2));
  const right = Math.min(width, Math.max(left + 1, Math.round(x + size / 2)));
  const bottom = Math.min(height, Math.max(top + 1, Math.round(y + size / 2)));

  let count = 0;

  output[offset] = 0;
  output[offset + 1] = 0;
  output[offset + 2] = 0;

  for (let py = top; py < bottom; py++) {
    for (let px = left; px < right; px++) {
      const o = (py * width + px) * 4;
      output[offset] += pixels[o];
      output[offset + 1] += pixels[o + 1];
      output[offset + 2] += pixels[o + 2];
      count++;
    }
  }

  if (count === 0) {
    return false;
  }

  output[offset] /= count;
  output[offset + 1] /= count;
  output[offset + 2] /= count;

  return true;
}

/**
 * Compares an icon in the screenshot with the 3★ students' icons. The icon's
 * place is only known roughly, so a few places and sizes are tried.
 */
function matchStudent(
  image: PixelImage,
  templates: StudentTemplates,
  centerX: number,
  centerY: number,
  iconWidth: number,
): StudentMatch {
  const distances = new Float32Array(templates.ids.length).fill(
    Number.POSITIVE_INFINITY,
  );

  const query = new Float32Array(PVP_ICON_SAMPLE_COUNT * 3);
  const valid = new Uint8Array(PVP_ICON_SAMPLE_COUNT);
  const step = iconWidth * 0.016;

  for (const size of [
    0.96,
    1,
    1.04,
  ]) {
    const w = iconWidth * size;
    const h = (w * PVP_ICON_TEMPLATE_HEIGHT) / PVP_ICON_TEMPLATE_WIDTH;

    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        for (const [index, { u, v }] of SAMPLE_POINTS.entries()) {
          const x = centerX + dx * step + (u - 0.5) * w;
          const y = centerY + dy * step + (v - 0.5) * h;

          valid[index] =
            x >= 0 &&
            y >= 0 &&
            x < image.width &&
            y < image.height &&
            sampleSquare(
              image,
              x,
              y,
              w / PVP_ICON_TEMPLATE_WIDTH,
              query,
              index * 3,
            )
              ? 1
              : 0;
        }

        for (let student = 0; student < templates.ids.length; student++) {
          if (!templates.threeStar[student]) {
            continue;
          }

          const base = student * PVP_ICON_TEMPLATE_BYTES;
          let total = 0;
          let count = 0;

          for (let point = 0; point < PVP_ICON_SAMPLE_COUNT; point++) {
            const t = base + point * 4;

            if (!valid[point] || templates.pixels[t + 3] < 200) {
              continue;
            }

            for (let channel = 0; channel < 3; channel++) {
              const delta =
                templates.pixels[t + channel] - query[point * 3 + channel];

              total += delta * delta;
            }

            count += 3;
          }

          if (count >= PVP_ICON_SAMPLE_COUNT * 1.5) {
            distances[student] = Math.min(
              distances[student],
              Math.sqrt(total / count),
            );
          }
        }
      }
    }
  }

  let best = -1;
  let second = -1;

  for (let student = 0; student < distances.length; student++) {
    if (best < 0 || distances[student] < distances[best]) {
      second = best;
      best = student;
    } else if (second < 0 || distances[student] < distances[second]) {
      second = student;
    }
  }

  // A portrait that's further from its student, under a label or a strong
  // shine, is still that student when no other comes close
  const margin =
    best < 0 || second < 0
      ? 1
      : (distances[second] - distances[best]) / distances[second];

  const clear =
    best >= 0 &&
    ((distances[best] <= MAX_PORTRAIT_DISTANCE &&
      margin >= MIN_PORTRAIT_MARGIN) ||
      (distances[best] <= MAX_COVERED_DISTANCE &&
        margin >= MIN_COVERED_MARGIN));

  return {
    studentId: clear ? templates.ids[best] : null,
    distances,
  };
}

function cardSignature(image: PixelImage, card: CardPlace, scale: number) {
  const signature = new Uint8Array(SIGNATURE_GRID * SIGNATURE_GRID * 3);
  const color = new Float32Array(3);
  const cell = (SIGNATURE_SPAN / SIGNATURE_GRID) * scale;

  for (let row = 0; row < SIGNATURE_GRID; row++) {
    for (let column = 0; column < SIGNATURE_GRID; column++) {
      sampleSquare(
        image,
        card.x +
          PORTRAIT_X * scale +
          (column - (SIGNATURE_GRID - 1) / 2) * cell,
        card.y + SIGNATURE_Y * scale + (row - (SIGNATURE_GRID - 1) / 2) * cell,
        cell,
        color,
        0,
      );

      signature.set(color, (row * SIGNATURE_GRID + column) * 3);
    }
  }

  return signature;
}

/** The banner type whose color fills more of the bar. */
function fillKind(
  filled: Record<RecruitmentKind, number>,
): RecruitmentKind | null {
  if (filled.permanent + filled.limited === 0) {
    return null;
  }

  return filled.limited > filled.permanent ? "limited" : "permanent";
}

/** The charge bar, which is in the screenshot's bottom right corner. */
function findChargeBar({
  width,
  height,
  pixels,
}: PixelImage): ChargeBar | null {
  const left = Math.floor(width / 2);
  const top = Math.floor(height / 2);

  function partOf(x: number, y: number): RecruitmentKind | "track" | null {
    const o = (y * width + x) * 4;

    if (
      Math.abs(pixels[o] - TRACK_GRAY) <= TRACK_TOLERANCE &&
      Math.abs(pixels[o + 1] - TRACK_GRAY) <= TRACK_TOLERANCE &&
      Math.abs(pixels[o + 2] - TRACK_GRAY) <= TRACK_TOLERANCE
    ) {
      return "track";
    }

    if (colorDistance(pixels, o, BAR_COLORS.permanent.fill) < COLOR_TOLERANCE) {
      return "permanent";
    }

    if (colorDistance(pixels, o, BAR_COLORS.limited.fill) < COLOR_TOLERANCE) {
      return "limited";
    }

    return null;
  }

  // The bar as a row shows it: stretches of the track and the fill, which the
  // labels at 100 and 200 interrupt
  function barInRow(y: number): BarRow | null {
    const runs: Span[] = [];

    for (let x = left; x < width; x++) {
      if (!partOf(x, y)) {
        continue;
      }

      const run = runs.at(-1);

      if (run && x - run.end <= BAR_SEAM * width) {
        run.end = x;
      } else {
        runs.push({
          start: x,
          end: x,
        });
      }
    }

    // Other things in the row are far from the bar, like the Confirm button
    const clusters: Span[][] = [];

    for (const run of runs) {
      if (run.end - run.start <= width * 0.01) {
        continue;
      }

      const cluster = clusters.at(-1);
      const previous = cluster?.at(-1);

      if (cluster && previous && run.start - previous.end < width * 0.045) {
        cluster.push(run);
      } else {
        clusters.push([
          run,
        ]);
      }
    }

    for (const segments of clusters) {
      if (segments.length < 2) {
        continue;
      }

      // The widest gap between the stretches is the 100 label
      let gap = 1;

      for (let i = 2; i < segments.length; i++) {
        if (
          segments[i].start - segments[i - 1].end >
          segments[gap].start - segments[gap - 1].end
        ) {
          gap = i;
        }
      }

      const start = segments[0].start;
      const labelStart = segments[gap - 1].end;
      const labelEnd = segments[gap].start;
      const middle = (labelStart + labelEnd) / 2;
      const end = (segments.at(-1) as Span).end;
      const proportion = (end - start) / (middle - start);

      if (
        middle - start > width * 0.05 &&
        proportion > 1.55 &&
        proportion < 2.1
      ) {
        return {
          start,
          labelStart,
          labelEnd,
          middle,
          end,
        };
      }
    }

    return null;
  }

  // The bar is several rows thick, and other rows only look like it by chance
  let best: BarRow[] = [];
  let rows: BarRow[] = [];
  let bestY = 0;

  for (let y = top; y <= height; y++) {
    const row = y < height ? barInRow(y) : null;

    if (
      row &&
      (rows.length === 0 || Math.abs(row.middle - rows[0].middle) < 4)
    ) {
      rows.push(row);
      continue;
    }

    if (rows.length > best.length) {
      best = rows;
      bestY = y - rows.length;
    }

    rows = row
      ? [
          row,
        ]
      : [];
  }

  if (best.length < Math.max(3, width * 0.003)) {
    return null;
  }

  const y = bestY + Math.floor(best.length / 2);

  const { labelStart, labelEnd, middle, end } =
    best[Math.floor(best.length / 2)];

  // The bar's ends are round
  const start = Math.min(...best.map((row) => row.start));

  const filled: Record<RecruitmentKind, number> = {
    permanent: 0,
    limited: 0,
  };

  let fillEnd = start;

  for (let x = start; x <= end; x++) {
    const part = partOf(x, y);

    if (part && part !== "track") {
      filled[part]++;
      fillEnd = x;
    }
  }

  function chargeAt(x: number) {
    return Math.max(
      0,
      Math.round(
        ((x - start) / (middle - start) - FILL_START) / FILL_PER_CHARGE,
      ),
    );
  }

  // The 100 label hides where the fill ends behind it
  const hidden = fillEnd >= labelStart - 2 && fillEnd <= labelEnd;

  return {
    start,
    middle,
    y,
    kind: fillKind(filled),
    chargeRange: hidden
      ? [
          chargeAt(labelStart),
          chargeAt(labelEnd),
        ]
      : [
          chargeAt(fillEnd),
          chargeAt(fillEnd),
        ],
  };
}

/**
 * The light text of a box as dark text on white. In each row, only what's
 * between the box's own color counts, which leaves out what's around its
 * rounded corners.
 */
function cutText(
  { width, pixels }: PixelImage,
  box: Box,
  isBox: (offset: number) => boolean,
): PixelImage {
  const cropWidth = box.right - box.left + 1;
  const cropHeight = box.bottom - box.top + 1;
  const crop = new Uint8ClampedArray(cropWidth * cropHeight * 4).fill(255);

  for (let y = box.top; y <= box.bottom; y++) {
    let first = -1;
    let last = -1;

    for (let x = box.left; x <= box.right; x++) {
      if (isBox((y * width + x) * 4)) {
        first = first < 0 ? x : first;
        last = x;
      }
    }

    for (let x = first; first >= 0 && x <= last; x++) {
      const o = (y * width + x) * 4;
      const light = Math.min(pixels[o], pixels[o + 1], pixels[o + 2]);
      const value = 255 - Math.max(0, Math.min(255, (light - 140) * 2.4));
      const t = ((y - box.top) * cropWidth + x - box.left) * 4;

      crop[t] = value;
      crop[t + 1] = value;
      crop[t + 2] = value;
    }
  }

  return {
    width: cropWidth,
    height: cropHeight,
    pixels: crop,
  };
}

/** The bounds of the pixels of a region that `matches`. */
function boundsOf(
  { width, height }: PixelImage,
  region: Box,
  matches: (offset: number) => boolean,
  minRowCount: number,
): Box | null {
  const left = Math.max(0, Math.round(region.left));
  const right = Math.min(width - 1, Math.round(region.right));
  const top = Math.max(0, Math.round(region.top));
  const bottom = Math.min(height - 1, Math.round(region.bottom));

  const box: Box = {
    left: width,
    top: -1,
    right: -1,
    bottom: -1,
  };

  for (let y = top; y <= bottom; y++) {
    let count = 0;
    let first = -1;
    let last = -1;

    for (let x = left; x <= right; x++) {
      if (matches((y * width + x) * 4)) {
        count++;
        first = first < 0 ? x : first;
        last = x;
      }
    }

    if (count < minRowCount) {
      // The box ends at the first row below it that isn't part of it
      if (box.top >= 0) {
        break;
      }

      continue;
    }

    box.top = box.top < 0 ? y : box.top;
    box.bottom = y;
    box.left = Math.min(box.left, first);
    box.right = Math.max(box.right, last);
  }

  return box.top < 0 ? null : box;
}

/**
 * The Recruitment Mileage's box. Its rows above and below the number are of
 * one color from side to side, unlike the dark parts of the icon next to it.
 */
function findMileageBox(
  { width, height }: PixelImage,
  region: Box,
  matches: (offset: number) => boolean,
  minWidth: number,
): Box | null {
  const left = Math.max(0, Math.round(region.left));
  const right = Math.min(width - 1, Math.round(region.right));
  const top = Math.max(0, Math.round(region.top));
  const bottom = Math.min(height - 1, Math.round(region.bottom));

  let box: Box | null = null;

  for (let y = top; y <= bottom; y++) {
    let start = -1;

    for (let x = left; x <= right + 1; x++) {
      if (x <= right && matches((y * width + x) * 4)) {
        start = start < 0 ? x : start;
        continue;
      }

      if (start >= 0 && x - start >= minWidth) {
        box ??= {
          left: start,
          right: x - 1,
          top: y,
          bottom: y,
        };

        // Rows further down belong to it when they're in the same place
        if (Math.abs(start - box.left) < minWidth / 4) {
          box.left = Math.min(box.left, start);
          box.right = Math.max(box.right, x - 1);
          box.bottom = y;
        }
      }

      start = -1;
    }
  }

  return box;
}

function regionOf(
  { width, height }: PixelImage,
  { left, right, top, bottom }: Box,
): Region {
  return {
    left: left / width,
    top: top / height,
    width: (right - left) / width,
    height: (bottom - top) / height,
  };
}

function isColor(pixels: PixelImage["pixels"], color: number[]) {
  return (offset: number) =>
    colorDistance(pixels, offset, color) < COLOR_TOLERANCE;
}

/** The bubble above the bar that says the charge, in the banner type's color. */
function findChargeBubble(image: PixelImage, bar: ChargeBar, barScale: number) {
  const end = bar.start + (bar.middle - bar.start) * 2;

  const bubbles = (
    [
      "permanent",
      "limited",
    ] as const
  ).map((kind) => {
    const matches = isColor(image.pixels, BAR_COLORS[kind].bubble);

    const box = boundsOf(
      image,
      {
        left: bar.start - 40 * barScale,
        right: end + 60 * barScale,
        top: bar.y + BUBBLE_TOP * barScale,
        bottom: bar.y + BUBBLE_BOTTOM * barScale,
      },
      matches,
      20 * barScale,
    );

    return {
      kind,
      box,
      matches,
      size: box ? (box.right - box.left) * (box.bottom - box.top) : 0,
    };
  });

  return bubbles[0].size >= bubbles[1].size ? bubbles[0] : bubbles[1];
}

/** The Recruitment Mileage's text and where it is. */
function findMileage(image: PixelImage, bar: ChargeBar, barScale: number) {
  const isMileage = isColor(image.pixels, MILEAGE_COLOR);

  const box = findMileageBox(
    image,
    {
      left: bar.start,
      right: image.width - 1,
      top: bar.y + MILEAGE_TOP * barScale,
      bottom: bar.y + MILEAGE_BOTTOM * barScale,
    },
    isMileage,
    MILEAGE_MIN_WIDTH * barScale,
  );

  if (!box) {
    return null;
  }

  return {
    text: cutText(image, box, isMileage),
    region: regionOf(image, box),
  };
}

/**
 * Reads the results of a recruitment: the cards, and the charge bar in the
 * corner. Null when the screenshot shows no recruited students.
 */
export function scanRecruitmentScreenshot(
  image: PixelImage,
  templates: StudentTemplates,
): RecruitmentScreenshotScan | null {
  const bar = findChargeBar(image);

  // The results always have the charge bar in the corner. Other screens can
  // have stars too, like the one that introduces a new student
  if (!bar) {
    return null;
  }

  const barScale = (bar.middle - bar.start) / BAR_HALF_LENGTH;
  const found = findCards(image, barScale);

  if (!found) {
    return null;
  }

  const { scale } = found;

  // Top row first, each from left to right
  const places = found.cards.sort((a, b) =>
    Math.abs(a.y - b.y) > CARD_PITCH * scale * 0.3 ? a.y - b.y : a.x - b.x,
  );

  const banner = matchStudent(
    image,
    templates,
    bar.start + (bar.middle - bar.start) * 2 + BANNER_X * barScale,
    bar.y + BANNER_Y * barScale,
    BANNER_WIDTH * barScale,
  );

  const bannerIndex = banner.studentId
    ? templates.ids.indexOf(banner.studentId)
    : -1;

  const cards = places.map((card): ScannedCard => {
    const signature = cardSignature(image, card, scale);

    const region = regionOf(image, {
      left: card.x + (CARD_CENTER_X - CARD_WIDTH / 2) * scale,
      right: card.x + (CARD_CENTER_X + CARD_WIDTH / 2) * scale,
      top: card.y + CARD_TOP * scale,
      bottom: card.y + CARD_BOTTOM * scale,
    });

    if (card.stars < 3) {
      return {
        stars: card.stars,
        pickup: false,
        studentId: null,
        signature,
        region,
      };
    }

    // No portrait to go by. 100 Elephs are the pick-up student's
    if (card.reward) {
      return {
        stars: card.stars,
        pickup: card.pickupReward,
        studentId: card.pickupReward ? banner.studentId : null,
        signature,
        region,
      };
    }

    const match = matchStudent(
      image,
      templates,
      card.x + PORTRAIT_X * scale,
      card.y + PORTRAIT_Y * scale,
      PORTRAIT_WIDTH * scale,
    );

    const best = Math.min(...match.distances);

    // The card is tinted, so the banner's untinted icon is the better reading
    const isBannerStudent =
      bannerIndex >= 0 &&
      match.distances[bannerIndex] <= MAX_PORTRAIT_DISTANCE &&
      match.distances[bannerIndex] <= best + BANNER_PREFERENCE;

    const pickup = isBannerStudent || hasPickupLabel(image, card, scale);
    const recognized = isBannerStudent ? null : match.studentId;

    return {
      stars: card.stars,
      pickup,
      // A pick-up whose portrait can't be made out is the banner's student
      studentId: recognized ?? (pickup ? banner.studentId : null),
      signature,
      region,
    };
  });

  let kind = bar.kind;
  let chargeText: PixelImage | null = null;
  let chargeRegion: Region | null = null;

  const bubble = findChargeBubble(image, bar, barScale);

  if (bubble.box) {
    // An empty bar has no color, but the bubble always does
    kind ??= bubble.kind;
    chargeText = cutText(image, bubble.box, bubble.matches);
    chargeRegion = regionOf(image, bubble.box);
  }

  const mileage = findMileage(image, bar, barScale);

  return {
    cards,
    kind,
    chargeRange: bar.chargeRange,
    chargeText,
    mileageText: mileage?.text ?? null,
    chargeRegion,
    mileageRegion: mileage?.region ?? null,
    bannerStudentId: banner.studentId,
  };
}
