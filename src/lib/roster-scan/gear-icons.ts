import {
  ITEM_ICON_HEIGHT,
  ITEM_ICON_PIXELS,
  ITEM_ICON_WIDTH,
} from "@/lib/inventory-scan/catalog-format";
import { similarity } from "@/lib/inventory-scan/icons";
import { resample } from "@/lib/inventory-scan/resample";
import type { Panel } from "@/lib/roster-scan/layout";
import type { GearIcon, PixelImage } from "@/lib/roster-scan/types";
import type { EquipmentKind } from "~prisma";

// The icon of the first gear slot on a 2000x1250 screenshot
const ICON_CENTER_X = 1136;
const ICON_CENTER_Y = 994;
const ICON_WIDTH = 153;
const SLOT_WIDTH = 145;

const STEP = ICON_WIDTH / ITEM_ICON_WIDTH;

const OFFSETS = [
  -3,
  0,
  3,
];

const OPAQUE = 0.75;

// Thin necklaces have too few pixels to go by
const MIN_ICON_PIXELS = ITEM_ICON_PIXELS * 0.04;

// The right icon scores 0.57 or more, and leads the other tiers by 0.35. Icons
// of other kinds score 0.5 at most
const MIN_SCORE = 0.55;
const MIN_LEAD = 0.3;

type GearTemplate = {
  tier: number;
  colors: Float32Array;
  mask: Uint16Array;
};

export type GearTemplates = Map<EquipmentKind, GearTemplate[]>;

/** The level at the top, the "E" at the top right and the tier's label. */
function isCovered(x: number, y: number) {
  return y < 0.24 || (y < 0.3 && x > 0.7) || (y > 0.68 && x < 0.5);
}

function toTemplate({ tier, pixels }: GearIcon): GearTemplate {
  const colors = new Float32Array(ITEM_ICON_PIXELS * 3);
  const mask: number[] = [];

  for (let i = 0; i < ITEM_ICON_PIXELS; i++) {
    const x = ((i % ITEM_ICON_WIDTH) + 0.5) / ITEM_ICON_WIDTH;
    const y = (Math.floor(i / ITEM_ICON_WIDTH) + 0.5) / ITEM_ICON_HEIGHT;

    colors.set(pixels.subarray(i * 4, i * 4 + 3), i * 3);

    if (pixels[i * 4 + 3] > OPAQUE * 255 && !isCovered(x, y)) {
      mask.push(i);
    }
  }

  return {
    tier,
    colors,
    mask: Uint16Array.from(mask),
  };
}

export function buildGearTemplates(icons: GearIcon[]): GearTemplates {
  const templates: GearTemplates = new Map();

  for (const icon of icons) {
    const template = toTemplate(icon);

    if (template.mask.length >= MIN_ICON_PIXELS) {
      templates.set(icon.kind, [
        ...(templates.get(icon.kind) ?? []),
        template,
      ]);
    }
  }

  return templates;
}

/** While the game lags, this can still be the icon of the student before. */
export function readGearIcon(
  image: PixelImage,
  panel: Panel,
  slot: number,
  templates: GearTemplate[],
) {
  const step = STEP * panel.scale;

  const left =
    panel.left +
    (ICON_CENTER_X + SLOT_WIDTH * slot - ICON_WIDTH / 2) * panel.scale;

  const top =
    panel.top + (ICON_CENTER_Y - (ITEM_ICON_HEIGHT / 2) * STEP) * panel.scale;

  const queries = OFFSETS.flatMap((dy) =>
    OFFSETS.map((dx) =>
      resample(
        image,
        left + dx * panel.scale,
        top + dy * panel.scale,
        step,
        ITEM_ICON_WIDTH,
        ITEM_ICON_HEIGHT,
      ),
    ),
  );

  const [best, second] = templates
    .map(({ tier, colors, mask }) => ({
      tier,
      score: Math.max(
        ...queries.map((query) => similarity(query, colors, mask)),
      ),
    }))
    .sort((a, b) => b.score - a.score);

  return best &&
    best.score >= MIN_SCORE &&
    best.score - (second?.score ?? 0) >= MIN_LEAD
    ? best.tier
    : null;
}
