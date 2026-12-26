import { type GearTemplates, readGearIcon } from "@/lib/roster-scan/gear-icons";
import {
  type Box,
  badgeInk,
  type ColorPatch,
  darkInk,
  heartInk,
  readPatch,
  shareOf,
  tealInk,
  tierInk,
  toInk,
  whiteInk,
} from "@/lib/roster-scan/ink";
import {
  findStudentPage,
  type Panel,
  type StudentPageLayout,
} from "@/lib/roster-scan/layout";
import { drawMaxLogo, MAX_LOGO_TEXT } from "@/lib/roster-scan/max-logo";
import {
  type LanguageStyles,
  styleOf,
  thinStyleOf,
} from "@/lib/roster-scan/styles";
import {
  drawText,
  type Ink,
  matchText,
  measureInk,
  measureText,
  type TextMatch,
  type TextPosition,
  type TextTemplate,
} from "@/lib/roster-scan/text";
import {
  type NumericField,
  type PixelImage,
  type Rect,
  ROSTER_SCAN_LANGUAGES,
  type RosterScanLanguage,
  type RosterScreenshotScan,
  type ScannedField,
  type ScannedValues,
  type ScanRegion,
  type StudentEquipment,
  type StudentName,
} from "@/lib/roster-scan/types";
import { WEAPON_STAR_LEVEL } from "@/lib/roster-scan/weapon";
import type { StarLevel, UELevel } from "@/lib/types";

// Positions are in the pixels of a 2000x1250 screenshot. The profile's are on the
// info panel, all others on the stats panel
const REGIONS: Record<ScanRegion, Rect> = {
  profile: {
    x: 40,
    y: 984,
    width: 620,
    height: 110,
  },
  talents: {
    x: 1048,
    y: 408,
    width: 672,
    height: 122,
  },
  skills: {
    x: 1048,
    y: 552,
    width: 672,
    height: 182,
  },
  weapon: {
    x: 1048,
    y: 758,
    width: 672,
    height: 148,
  },
  gear: {
    x: 1048,
    y: 924,
    width: 672,
    height: 140,
  },
};

const LEVEL_BOX: Box = {
  x: 54,
  y: 1053,
  width: 78,
  height: 34,
};

const LEVEL_POSITION: TextPosition = {
  x: 6,
  baseline: 27,
  align: "left",
};

const BOND_BOX: Box = {
  x: 64,
  y: 1002,
  width: 46,
  height: 40,
};

const BOND_POSITION: TextPosition = {
  x: 24,
  baseline: 27,
  align: "center",
};

const SKILL_CENTERS = [
  1134,
  1302,
  1466,
  1632,
] as const;

const SKILL_BOX: Box = {
  x: -40,
  y: 692,
  width: 80,
  height: 32,
};

const SKILL_POSITION: TextPosition = {
  x: 40,
  baseline: 26,
  align: "center",
};

const TIER_STARTS = [
  1070,
  1215,
  1360,
  1505,
] as const;

const TIER_BOX: Box = {
  x: -3,
  y: 1022,
  width: 58,
  height: 34,
};

const TIER_POSITION: TextPosition = {
  x: 3,
  baseline: 26,
  align: "left",
};

// A talent's level is on a blue badge right after the stat's value. The rows
// below its text have nothing else in them
const TALENT_ROWS: Record<TalentField, Box> = {
  hpLevel: {
    x: 1070,
    y: 452,
    width: 320,
    height: 5,
  },
  attackLevel: {
    x: 1394,
    y: 452,
    width: 340,
    height: 5,
  },
  healLevel: {
    x: 1394,
    y: 509,
    width: 340,
    height: 5,
  },
};

const MIN_BADGE_WIDTH = 40;
const MAX_BADGE_WIDTH = 85;

// Compression leaves gaps this wide in a badge
const MAX_BADGE_GAP = 9;

// Wider than any blue in the labels, so there may be a badge
const MIN_DOUBTFUL_BADGE_WIDTH = 33;

// From the badge's left edge, as its width can still be that of another student's
const TALENT_BOX: Box = {
  x: 0,
  y: -23,
  width: 72,
  height: 26,
};

const TALENT_POSITION: TextPosition = {
  x: 5,
  baseline: 21,
  align: "left",
};

const BADGE_EDGE = 2;
const BADGE_PADDING = 3;

// The part of the padding that can be as light as text
const MAX_PADDING_INK = 0.25;

// Only the highest level is in yellow, which covers a quarter of its box
const MIN_BADGE_YELLOW = 30;
const MIN_MAX_TALENT_YELLOW = 0.1;

const NAME_BOX: Box = {
  x: 112,
  y: 994,
  width: 298,
  height: 58,
};

const NAME_POSITION: TextPosition = {
  x: 5,
  baseline: 42,
  align: "left",
};

// The game shows a name in the largest whole font size that fits, from this one. The
// space for it is between these two: names of 290.3 fit, but others of 288.8 didn't
const NAME_FONT_SIZE = 30;
const MIN_NAME_SPACE = 288;
const MAX_NAME_SPACE = 291;

const NAME_WIDTH_TOLERANCE = 0.08;
const MIN_NAME_WIDTH_TOLERANCE = 6;

// Half a pixel matters for names like Miyu and Miyo, so the closest ones are also
// drawn in between pixels
const CLOSEST_NAMES = 4;

const NAME_OFFSETS = [
  [
    0,
    0,
  ],
  [
    0.5,
    0,
  ],
  [
    0,
    0.5,
  ],
  [
    0.5,
    0.5,
  ],
] as const;

// Stars are right-aligned, so the last ones are always there
const STAR_CENTERS = [
  512,
  490,
  468,
  446,
  425,
] as const;

const STAR_Y = 1031;

const WEAPON_STAR_CENTERS = [
  1684,
  1658,
  1632,
  1607,
] as const;

const WEAPON_STAR_Y = 878;

// The lock that covers a weapon at first dims its stars, but they still have over a
// third less red than blue. What's around them has a quarter at most
const MIN_DIMMED_BLUE = 60;
const MIN_DIMMED_CYAN = 0.33;

const STAR_SAMPLE = 5;

// Lit stars fill at least half of their sample, even on blurry videos
const MIN_LIT_STAR = 0.25;

// The stars that unlock the last two skills, which have no level until then
const ENHANCED_SKILL_STAR = 2;
const SUB_SKILL_STAR = 3;

const MIN_LABEL_TEAL = 0.04;

const SEARCH_MARGIN = 4;

// Matching strings score 0.9 or more on the samples, and others lead by less
const MIN_READ_SCORE = 0.6;
const MIN_CERTAIN_SCORE = 0.8;
const MIN_CERTAIN_LEAD = 0.01;

// On small pages, wrong tiers led by up to 0.018. On larger ones, right tiers can
// lead by less
const MAX_SMALL_TIER_SCALE = 0.8;
const MIN_SMALL_TIER_LEAD = 0.025;

const MAX_CLOSE_TIER_LEAD = 0.06;

// While the game lags, the 0 of a T10 can be half outside of its label. By its color,
// it scores 0.74 or more, and leads T1 by 0.23
const MIN_SPILLED_SCORE = 0.7;
const MIN_SPILLED_LEAD = 0.1;

// How far the best name is from a perfect match, as a share of how far the second
// best is. Even for names like Rena and Rana, it's only about half as far
const MAX_CERTAIN_NAME_ERROR = 0.75;

// Under 1000 pixels wide at 16:10
const MIN_CERTAIN_SCALE = 0.5;

// English and Korean digits are much alike, so when the name doesn't fit, languages
// that are this close are tried too
const MAX_LANGUAGE_LEAD = 0.1;

// Below this, the level isn't text, so this isn't the Student page
const MIN_PAGE_SCORE = 0.7;

const BOND_GEAR_SLOT = 3;

const MAX_LEVEL = 90;
const MAX_BOND = 100;
const MAX_EX_SKILL = 5;
const MAX_SKILL = 10;
const MAX_TIER = 10;
const MAX_BOND_GEAR_TIER = 2;
const MAX_TALENT = 25;

const FIELD_TEXTS: Record<DigitField, FieldText> = {
  level: {
    box: LEVEL_BOX,
    position: LEVEL_POSITION,
    prefix: "Lv.",
    max: MAX_LEVEL,
  },
  bond: {
    box: BOND_BOX,
    position: BOND_POSITION,
    prefix: "",
    max: MAX_BOND,
  },
  skill: {
    box: SKILL_BOX,
    position: SKILL_POSITION,
    prefix: "Lv.",
    max: MAX_SKILL,
  },
  tier: {
    box: TIER_BOX,
    position: TIER_POSITION,
    prefix: "T",
    max: MAX_TIER,
  },
  talent: {
    box: TALENT_BOX,
    position: TALENT_POSITION,
    prefix: "Lv.",
    max: MAX_TALENT,
  },
};

const SKILL_FIELDS = [
  "ex",
  "basic",
  "enhanced",
  "sub",
] as const;

// The last slot has the student's own bond gear, which isn't an equipment item
const GEAR_FIELDS = [
  "equipmentSlot1",
  "equipmentSlot2",
  "equipmentSlot3",
] as const;

const NOT_READ: Reading = {
  value: null,
  score: 0,
  certain: false,
};

const LOCKED_SKILL: Reading = {
  value: 1,
  score: 1,
  certain: true,
};

type TalentField = "hpLevel" | "attackLevel" | "healLevel";

type DigitField = Exclude<keyof LanguageStyles, "name">;

type HeaderReading = {
  language: RosterScanLanguage;
  level: Reading;
  bond: Reading;
};

type TierReading = Reading & {
  closeTiers: number[];
};

type GearField = (typeof GEAR_FIELDS)[number];

type Build = Pick<RosterScreenshotScan, "values" | "uncertain"> & {
  closeTiers: Record<GearField, number[]>;
};

type GearKnowledge = {
  equipment: StudentEquipment;
  templates: GearTemplates;
};

type FieldText = {
  box: Box;
  position: TextPosition;
  prefix: string;
  max: number;
};

type NameCandidate = {
  name: string;
  size: number;
};

type FoundPage = {
  width: number;
  height: number;
  page: StudentPageLayout;
};

type Reading = {
  value: number | null;
  score: number;
  certain: boolean;
};

/** The drawings of each value, from 1, in every style it can have. */
const digitTemplates = new Map<string, TextTemplate[][]>();

/** For blurry images of the same size. */
let lastPage: FoundPage | null = null;

function softnessOf({ scale }: Panel) {
  if (scale >= 0.85) {
    return 1;
  }

  return scale >= 0.7 ? 2 : 3;
}

function isTooSmall({ scale }: Panel) {
  return scale < MIN_CERTAIN_SCALE;
}

function textToNumber(text: string) {
  return Number.parseInt(text.replace(/^\D+/, ""), 10);
}

function digitTemplatesFor(
  language: RosterScanLanguage,
  field: DigitField,
  softness: number,
) {
  const key = `${language}:${field}:${softness}`;
  const known = digitTemplates.get(key);

  if (known) {
    return known;
  }

  const { box, position, prefix, max } = FIELD_TEXTS[field];
  const thinStyle = thinStyleOf(language, field);

  const styles = [
    styleOf(language, field),
    ...(thinStyle
      ? [
          thinStyle,
        ]
      : []),
  ];

  // By value, so that the first ones are those of a lower maximum
  const templates = Array.from(
    {
      length: max,
    },
    (_, index) =>
      styles.map((style) =>
        drawText(
          `${prefix}${index + 1}`,
          style,
          position,
          box.width,
          box.height,
          SEARCH_MARGIN,
          softness,
        ),
      ),
  );

  digitTemplates.set(key, templates);

  return templates;
}

function toReading(match: TextMatch | null, toNumber = textToNumber): Reading {
  if (!match || match.score < MIN_READ_SCORE) {
    return NOT_READ;
  }

  return {
    value: toNumber(match.text),
    score: match.score,
    certain: match.score >= MIN_CERTAIN_SCORE && match.lead >= MIN_CERTAIN_LEAD,
  };
}

function readNumber(
  ink: Ink,
  language: RosterScanLanguage,
  field: DigitField,
  panel: Panel,
  max?: number,
) {
  const templates = digitTemplatesFor(language, field, softnessOf(panel));

  return toReading(matchText(ink, templates.slice(0, max).flat()));
}

function moveBox(box: Box, x: number, y = 0): Box {
  return {
    ...box,
    x: box.x + x,
    y: box.y + y,
  };
}

function isYellow(red: number, green: number, blue: number) {
  return red > 200 && green > 170 && blue < 180 && red - blue > 60;
}

function isCyan(red: number, green: number, blue: number) {
  return red < 205 && green > 200 && blue > 215 && blue - red > 45;
}

function isWeaponStar(red: number, green: number, blue: number) {
  return (
    isCyan(red, green, blue) ||
    (blue > MIN_DIMMED_BLUE &&
      Math.min(green, blue) - red > blue * MIN_DIMMED_CYAN)
  );
}

function isLabelTeal(red: number, green: number, blue: number) {
  return blue - red > 70 && green > red;
}

function isBadgeBlue(red: number, green: number, blue: number) {
  return (
    red > 20 &&
    red < 120 &&
    green > 65 &&
    green < 145 &&
    blue > 100 &&
    blue < 195 &&
    blue - red > 35
  );
}

/** Nothing else on a badge has more red than blue, however blurry it is. */
function isBadgeYellow(red: number, _green: number, blue: number) {
  return red - blue > MIN_BADGE_YELLOW;
}

function countStars(
  image: PixelImage,
  panel: Panel,
  centers: readonly number[],
  y: number,
  isStar: typeof isYellow,
) {
  const lit = centers.map((x) => {
    const patch = readPatch(image, panel, {
      x: x - Math.floor(STAR_SAMPLE / 2),
      y: y - Math.floor(STAR_SAMPLE / 2),
      width: STAR_SAMPLE,
      height: STAR_SAMPLE,
    });

    return shareOf(patch, isStar) > MIN_LIT_STAR;
  });

  const missing = lit.indexOf(false);
  const count = missing < 0 ? lit.length : missing;

  return {
    count,
    certain: !lit.includes(true, count),
  };
}

function readSkill(
  image: PixelImage,
  { stats }: StudentPageLayout,
  language: RosterScanLanguage,
  slot: number,
): Reading {
  const max = slot === 0 ? MAX_EX_SKILL : MAX_SKILL;
  const ink = toInk(
    readPatch(image, stats, moveBox(SKILL_BOX, SKILL_CENTERS[slot])),
    darkInk,
  );

  const softness = softnessOf(stats);

  const match = matchText(ink, [
    ...digitTemplatesFor(language, "skill", softness)
      .slice(0, max - 1)
      .flat(),
    drawMaxLogo(ink.width, ink.height, SEARCH_MARGIN),
  ]);

  return toReading(match, (text) =>
    text === MAX_LOGO_TEXT ? max : textToNumber(text),
  );
}

function isSpilledMaxTier(
  patch: ColorPatch,
  language: RosterScanLanguage,
  panel: Panel,
) {
  const templates = digitTemplatesFor(language, "tier", softnessOf(panel));

  const match = matchText(toInk(patch, tealInk), [
    ...templates[0],
    ...templates[MAX_TIER - 1],
  ]);

  return (
    match !== null &&
    textToNumber(match.text) === MAX_TIER &&
    match.score >= MIN_SPILLED_SCORE &&
    match.lead >= MIN_SPILLED_LEAD
  );
}

function readTier(
  image: PixelImage,
  { stats }: StudentPageLayout,
  language: RosterScanLanguage,
  slot: number,
): TierReading {
  const max = slot === BOND_GEAR_SLOT ? MAX_BOND_GEAR_TIER : MAX_TIER;
  const patch = readPatch(image, stats, moveBox(TIER_BOX, TIER_STARTS[slot]));

  const match = matchText(
    tierInk(patch),
    digitTemplatesFor(language, "tier", softnessOf(stats)).slice(0, max).flat(),
  );

  const reading = toReading(match);

  const minLead =
    stats.scale < MAX_SMALL_TIER_SCALE ? MIN_SMALL_TIER_LEAD : MIN_CERTAIN_LEAD;

  const certain = reading.certain && match !== null && match.lead >= minLead;

  if (
    max === MAX_TIER &&
    (reading.value === 1 || !certain) &&
    isSpilledMaxTier(patch, language, stats)
  ) {
    return {
      value: MAX_TIER,
      score: 1,
      certain: true,
      closeTiers: [],
    };
  }

  // Slots without gear have no label
  if (reading.value === null && shareOf(patch, isLabelTeal) < MIN_LABEL_TEAL) {
    return {
      value: 0,
      score: 1,
      certain: true,
      closeTiers: [],
    };
  }

  const closeTiers = [
    ...(match?.scores ?? []),
  ]
    .filter(([, score]) => reading.score - score <= MAX_CLOSE_TIER_LEAD)
    .map(([text]) => textToNumber(text));

  return {
    ...reading,
    certain,
    closeTiers: reading.value === null ? [] : closeTiers,
  };
}

/** Text up to the badge's right edge may go on, white on white. */
function hasClearPadding({ width, height, colors }: ColorPatch, end: number) {
  // A badge that's wider than the patch still has the width of another student's
  const right = Math.min(end - BADGE_EDGE, width);

  let light = 0;

  for (let y = 0; y < height; y++) {
    for (let x = right - BADGE_PADDING; x < right; x++) {
      const i = (y * width + x) * 3;

      light += isBadgeBlue(colors[i], colors[i + 1], colors[i + 2]) ? 0 : 1;
    }
  }

  return light <= height * BADGE_PADDING * MAX_PADDING_INK;
}

function readTalent(
  image: PixelImage,
  { stats }: StudentPageLayout,
  language: RosterScanLanguage,
  field: TalentField,
): Reading {
  const row = TALENT_ROWS[field];
  const { width, height, colors } = readPatch(image, stats, row);

  let left = 0;
  let badgeWidth = 0;

  for (let y = 0; y < height; y++) {
    let start = 0;
    let last = Number.NEGATIVE_INFINITY;

    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3;

      if (!isBadgeBlue(colors[i], colors[i + 1], colors[i + 2])) {
        continue;
      }

      if (x - last > MAX_BADGE_GAP + 1) {
        start = x;
      }

      last = x;

      if (x - start + 1 > badgeWidth) {
        left = start;
        badgeWidth = x - start + 1;
      }
    }
  }

  if (badgeWidth < MIN_BADGE_WIDTH || badgeWidth > MAX_BADGE_WIDTH) {
    return {
      value: 0,
      score: 1,
      certain: badgeWidth < MIN_DOUBTFUL_BADGE_WIDTH,
    };
  }

  const patch = readPatch(
    image,
    stats,
    moveBox(TALENT_BOX, row.x + left, row.y),
  );

  if (shareOf(patch, isBadgeYellow) >= MIN_MAX_TALENT_YELLOW) {
    return {
      value: MAX_TALENT,
      score: 1,
      certain: true,
    };
  }

  const ink = toInk(patch, badgeInk);

  const reading = readNumber(
    {
      ...ink,
      ignored: Uint8Array.from(ink.values, (_, i) => {
        const x = i % ink.width;

        return x < BADGE_EDGE || x >= badgeWidth - BADGE_EDGE ? 1 : 0;
      }),
    },
    language,
    "talent",
    stats,
  );

  return {
    ...reading,
    certain: reading.certain && hasClearPadding(patch, badgeWidth),
  };
}

function nameScales(fullWidth: number) {
  const scales: number[] = [];

  for (let size = NAME_FONT_SIZE; size > 0; size--) {
    const scale = size / NAME_FONT_SIZE;
    const width = fullWidth * scale;

    if (width <= MAX_NAME_SPACE) {
      scales.push(scale);
    }

    if (width <= MIN_NAME_SPACE) {
      break;
    }
  }

  return scales;
}

function readStudent(
  image: PixelImage,
  { info }: StudentPageLayout,
  language: RosterScanLanguage,
  students: StudentName[],
) {
  const ink = toInk(readPatch(image, info, NAME_BOX), whiteInk);
  const nameWidth = measureInk(ink);
  const style = styleOf(language, "name");
  const candidates: NameCandidate[] = [];

  for (const { name } of students) {
    const { width, inkWidth } = measureText(name, style);

    for (const scale of nameScales(width)) {
      const expected = inkWidth * scale;

      const tolerance = Math.max(
        MIN_NAME_WIDTH_TOLERANCE,
        expected * NAME_WIDTH_TOLERANCE,
      );

      if (Math.abs(nameWidth - expected) <= tolerance) {
        candidates.push({
          name,
          size: style.size * scale,
        });
      }
    }
  }

  function drawName({ name, size }: NameCandidate, x = 0, y = 0) {
    return drawText(
      name,
      {
        ...style,
        size,
      },
      {
        ...NAME_POSITION,
        x: NAME_POSITION.x + x,
        baseline: NAME_POSITION.baseline + y,
      },
      ink.width,
      ink.height,
      SEARCH_MARGIN,
      softnessOf(info),
    );
  }

  const roughMatch = matchText(
    ink,
    candidates.map((candidate) => drawName(candidate)),
  );

  const closest = [
    ...(roughMatch?.scores ?? []),
  ]
    .sort(([, a], [, b]) => b - a)
    .slice(0, CLOSEST_NAMES)
    .map(([name]) => name);

  const match = matchText(
    ink,
    candidates
      .filter(({ name }) => closest.includes(name))
      .flatMap((candidate) =>
        NAME_OFFSETS.map(([x, y]) => drawName(candidate, x, y)),
      ),
  );

  if (!match || match.score < MIN_READ_SCORE) {
    return {
      id: null,
      certain: false,
    };
  }

  return {
    id: students.find(({ name }) => name === match.text)?.id ?? null,
    certain:
      match.score >= MIN_CERTAIN_SCORE &&
      1 - match.score <=
        (1 - match.score + match.lead) * MAX_CERTAIN_NAME_ERROR,
  };
}

function headerScore({ level, bond }: HeaderReading) {
  return level.score + bond.score;
}

function readHeaders(image: PixelImage, { info }: StudentPageLayout) {
  const levelInk = toInk(readPatch(image, info, LEVEL_BOX), whiteInk);
  const bondInk = heartInk(readPatch(image, info, BOND_BOX));

  const readings = ROSTER_SCAN_LANGUAGES.map(
    (language): HeaderReading => ({
      language,
      level: readNumber(levelInk, language, "level", info),
      bond: readNumber(bondInk, language, "bond", info),
    }),
  );

  return readings.sort((a, b) => headerScore(b) - headerScore(a));
}

function readValues(
  image: PixelImage,
  page: StudentPageLayout,
  { language, level, bond }: HeaderReading,
): Build | null {
  const stars = countStars(image, page.info, STAR_CENTERS, STAR_Y, isYellow);

  const weaponStars = countStars(
    image,
    page.stats,
    WEAPON_STAR_CENTERS,
    WEAPON_STAR_Y,
    isWeaponStar,
  );

  const [gear1, gear2, gear3, bondGear] = TIER_STARTS.map((_, slot) =>
    readTier(image, page, language, slot),
  );

  const readings: Record<NumericField, Reading> = {
    level,
    relationshipRank: bond,
    ex: readSkill(image, page, language, 0),
    basic: readSkill(image, page, language, 1),
    enhanced: readSkill(image, page, language, 2),
    sub: readSkill(image, page, language, 3),
    equipmentSlot1: gear1,
    equipmentSlot2: gear2,
    equipmentSlot3: gear3,
    equipmentSlot4: bondGear,
    attackLevel: readTalent(image, page, language, "attackLevel"),
    hpLevel: readTalent(image, page, language, "hpLevel"),
    healLevel: readTalent(image, page, language, "healLevel"),
  };

  // The page's other tabs have the same header, but no skills
  if (SKILL_FIELDS.every((field) => readings[field].value === null)) {
    return null;
  }

  const canHaveWeapon = stars.count === WEAPON_STAR_LEVEL;

  function isLocked(field: "enhanced" | "sub", unlockStar: number) {
    return (
      stars.count > 0 &&
      stars.count < unlockStar &&
      readings[field].value === null
    );
  }

  if (isLocked("enhanced", ENHANCED_SKILL_STAR)) {
    readings.enhanced = LOCKED_SKILL;
  }

  if (isLocked("sub", SUB_SKILL_STAR)) {
    readings.sub = LOCKED_SKILL;
  }

  const values: ScannedValues = {};
  const uncertain: ScannedField[] = [];
  const isSmall = isTooSmall(page.stats);

  for (const field of Object.keys(readings) as NumericField[]) {
    const { value, certain } = readings[field];

    if (value !== null) {
      values[field] = value;
    }

    if (!certain || isSmall) {
      uncertain.push(field);
    }
  }

  if (stars.count > 0) {
    values.starLevel = stars.count as StarLevel;
  }

  if (canHaveWeapon && weaponStars.count > 0) {
    values.ueLevel = weaponStars.count as UELevel;
  } else if (stars.count > 0 && !canHaveWeapon) {
    values.ueLevel = null;
  }

  if (!stars.certain || stars.count === 0 || isSmall) {
    uncertain.push("starLevel");
  }

  if (
    !weaponStars.certain ||
    weaponStars.count > 0 !== canHaveWeapon ||
    isSmall
  ) {
    uncertain.push("ueLevel");
  }

  return {
    values,
    uncertain,
    closeTiers: {
      equipmentSlot1: gear1.closeTiers,
      equipmentSlot2: gear2.closeTiers,
      equipmentSlot3: gear3.closeTiers,
    },
  };
}

/** Icons only settle doubtful tiers, as they load later than the text. */
function settleTiers(
  image: PixelImage,
  { stats }: StudentPageLayout,
  { closeTiers, values, uncertain }: Build,
  studentId: string | null,
  { equipment, templates }: GearKnowledge,
) {
  const kinds = (studentId && equipment[studentId]) || [];
  const settled: Partial<Record<GearField, number>> = {};

  for (const [slot, field] of GEAR_FIELDS.entries()) {
    const icons = templates.get(kinds[slot]);

    if (!icons || !uncertain.includes(field)) {
      continue;
    }

    const tier = readGearIcon(image, stats, slot, icons);

    if (tier !== null && closeTiers[field].includes(tier)) {
      settled[field] = tier;
    }
  }

  return {
    values: {
      ...values,
      ...settled,
    },
    uncertain: isTooSmall(stats)
      ? uncertain
      : uncertain.filter((field) => !(field in settled)),
  };
}

function placeRegion({ left, top, scale }: Panel, region: Rect): Rect {
  return {
    x: left + region.x * scale,
    y: top + region.y * scale,
    width: region.width * scale,
    height: region.height * scale,
  };
}

/**
 * Returns null when it isn't a student's page. `loadNames` also has to load the
 * font of the names.
 */
export async function scanRosterScreenshot(
  image: PixelImage,
  loadNames: (language: RosterScanLanguage) => Promise<StudentName[]>,
  gear: GearKnowledge,
): Promise<RosterScreenshotScan | null> {
  const { width, height } = image;

  const page = findStudentPage(
    image,
    lastPage?.width === width && lastPage.height === height
      ? lastPage.page
      : null,
  );

  if (!page) {
    return null;
  }

  const headers = readHeaders(image, page);
  let header = headers[0];

  if (header.level.score < MIN_PAGE_SCORE) {
    return null;
  }

  let build = readValues(image, page, header);

  if (!build) {
    return null;
  }

  lastPage = {
    width,
    height,
    page,
  };

  let student = readStudent(
    image,
    page,
    header.language,
    await loadNames(header.language),
  );

  const lookalikes = headers
    .slice(1)
    .filter(
      (other) =>
        headerScore(headers[0]) - headerScore(other) < MAX_LANGUAGE_LEAD,
    );

  for (const other of lookalikes) {
    if (student.certain) {
      break;
    }

    const otherStudent = readStudent(
      image,
      page,
      other.language,
      await loadNames(other.language),
    );

    if (otherStudent.certain) {
      header = other;
      student = otherStudent;
      build = readValues(image, page, other) ?? build;
    }
  }

  return {
    width,
    height,
    regions: {
      profile: placeRegion(page.info, REGIONS.profile),
      talents: placeRegion(page.stats, REGIONS.talents),
      skills: placeRegion(page.stats, REGIONS.skills),
      weapon: placeRegion(page.stats, REGIONS.weapon),
      gear: placeRegion(page.stats, REGIONS.gear),
    },
    language: header.language,
    studentId: student.id,
    studentUncertain: !student.certain,
    ...settleTiers(
      image,
      page,
      build,
      student.certain ? student.id : null,
      gear,
    ),
  };
}
