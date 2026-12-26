import type { TextTemplate } from "@/lib/roster-scan/text";

export const MAX_LOGO_TEXT = "MAX";

// The picture shown for a skill's highest level: how dark every second pixel is,
// from 0 to 9. Its yellow isn't used, as compressed images lose it
const MAX_LOGO = [
  "0000000000000000000000000000000000000000",
  "0000000123333333210001333101332102332100",
  "0000002576666666762036666645666446666300",
  "0000014521111111155343001455303663035200",
  "0000024424531353124641110444411541254000",
  "0000024325841485125640220442430111441000",
  "0000034226731484037621440441441014510000",
  "0000044126621573048512641341352135200000",
  "0000044037511672057300110343541135300000",
  "0000143047412662155112211357522225400000",
  "0000242058403751254147852376335535520000",
  "0000342157304841342244452354358644640000",
  "0000354477536863554552365555664565641000",
  "0000146643564356666520146666531356520000",
  "0000001000010001101000001111000001000000",
  "0000000000000000000000000000000000000000",
] as const;

const PIXEL_SIZE = 2;

export function drawMaxLogo(
  width: number,
  height: number,
  margin: number,
): TextTemplate {
  const fullWidth = width + margin * 2;
  const fullHeight = height + margin * 2;
  const values = new Float32Array(fullWidth * fullHeight);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const row = MAX_LOGO[Math.floor(y / PIXEL_SIZE)];
      const digit = row?.[Math.floor(x / PIXEL_SIZE)];

      values[(y + margin) * fullWidth + x + margin] = Number(digit ?? 0);
    }
  }

  return {
    text: MAX_LOGO_TEXT,
    margin,
    width: fullWidth,
    height: fullHeight,
    values,
  };
}
