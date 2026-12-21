import type { PixelImage } from "@/lib/inventory-scan/types";
import {
  PVP_ICON_SAMPLE_COUNT,
  PVP_ICON_TEMPLATE_BYTES,
  PVP_ICON_TEMPLATE_HEIGHT,
  PVP_ICON_TEMPLATE_WIDTH,
  pvpIconSamplePoints,
} from "@/lib/pvp/icon-match";

const SIZES = [
  0.96,
  1,
  1.04,
];

// The portrait's place is tried this many steps of `STEP` of its width away
const REACH = 2;
const STEP = 0.016;

const SAMPLE_POINTS = pvpIconSamplePoints().map(({ u, v }) => ({
  u:
    (Math.round(u * (PVP_ICON_TEMPLATE_WIDTH - 1)) + 0.5) /
    PVP_ICON_TEMPLATE_WIDTH,
  v:
    (Math.round(v * (PVP_ICON_TEMPLATE_HEIGHT - 1)) + 0.5) /
    PVP_ICON_TEMPLATE_HEIGHT,
}));

export type PortraitTemplates = {
  ids: string[];
  /** `PVP_ICON_TEMPLATE_BYTES` per student */
  pixels: Uint8Array;
};

export type PortraitPlace = {
  x: number;
  y: number;
  width: number;
};

export type PortraitMatchOptions = {
  allowed?: readonly boolean[];
  /** Parts of the portrait that something covers, in shares of the icon */
  covered?: (u: number, v: number) => boolean;
};

export type PortraitDistances = {
  /** Each student's distance, by index; Infinity for the ones left out */
  distances: Float32Array;
  best: number;
  /** How much further the runner-up is, as a share of its distance */
  margin: number;
};

export function sampleSquare(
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

export function matchPortrait(
  image: PixelImage,
  templates: PortraitTemplates,
  { x: centerX, y: centerY, width: iconWidth }: PortraitPlace,
  { allowed, covered }: PortraitMatchOptions = {},
): PortraitDistances {
  const distances = new Float32Array(templates.ids.length).fill(
    Number.POSITIVE_INFINITY,
  );

  const query = new Float32Array(PVP_ICON_SAMPLE_COUNT * 3);
  const valid = new Uint8Array(PVP_ICON_SAMPLE_COUNT);
  const step = iconWidth * STEP;

  for (const size of SIZES) {
    const w = iconWidth * size;
    const h = (w * PVP_ICON_TEMPLATE_HEIGHT) / PVP_ICON_TEMPLATE_WIDTH;

    for (let dy = -REACH; dy <= REACH; dy++) {
      for (let dx = -REACH; dx <= REACH; dx++) {
        for (const [index, { u, v }] of SAMPLE_POINTS.entries()) {
          const x = centerX + dx * step + (u - 0.5) * w;
          const y = centerY + dy * step + (v - 0.5) * h;

          valid[index] =
            !covered?.(u, v) &&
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
          if (allowed && !allowed[student]) {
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

  const margin =
    best < 0 || second < 0
      ? 1
      : (distances[second] - distances[best]) / distances[second];

  return {
    distances,
    best,
    margin,
  };
}
