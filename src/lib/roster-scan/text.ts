// Text is read by drawing every string a field can have in the game's own font, and
// comparing the drawings with the screenshot. Its characters overlap, so they can't
// be compared one by one.

export type Ink = {
  width: number;
  height: number;
  values: Float32Array;
  /** Pixels that can be either, set to 1 */
  ignored?: Uint8Array;
};

export type TextStyle = {
  font: string;
  size: number;
  /** Added after each character, as the game sets some text tighter */
  spacing?: number;
  /** How far text leans, per its height */
  lean?: number;
  /** An outline in the text's color, for the game's artificial bold */
  bold?: number;
};

export type TextPosition = {
  x: number;
  baseline: number;
  align: "left" | "center";
};

/** A drawn string, with `margin` pixels more on each side than the field. */
export type TextTemplate = Ink & {
  text: string;
  margin: number;
};

export type TextMatch = {
  text: string;
  score: number;
  /** How much better it scored than the next best string */
  lead: number;
  scores: Map<string, number>;
};

type Shift = {
  x: number;
  y: number;
  score: number;
};

let drawing: OffscreenCanvasRenderingContext2D | null = null;

/** The game doesn't kern its text, and doesn't move characters to whole pixels. */
function setFont(
  context: OffscreenCanvasRenderingContext2D,
  font: string,
  size: number,
) {
  context.font = `${size}px "${font}"`;
  context.fontKerning = "none";
  context.textRendering = "geometricPrecision";
}

function drawingContext(width: number, height: number) {
  drawing ??= new OffscreenCanvas(width, height).getContext("2d", {
    willReadFrequently: true,
  });

  if (!drawing) {
    throw new Error("Canvas rendering unavailable");
  }

  // Setting the size also resets the context
  drawing.canvas.width = width;
  drawing.canvas.height = height;

  return drawing;
}

/** Evens out how sharp the screenshot and the drawings are. */
export function soften({ width, height, values }: Ink): Ink {
  const rows = new Float32Array(values.length);
  const output = new Float32Array(values.length);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const before = x > 0 ? values[i - 1] : values[i];
      const after = x < width - 1 ? values[i + 1] : values[i];

      rows[i] = (before + 2 * values[i] + after) / 4;
    }
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const above = y > 0 ? rows[i - width] : rows[i];
      const below = y < height - 1 ? rows[i + width] : rows[i];

      output[i] = (above + 2 * rows[i] + below) / 4;
    }
  }

  return {
    width,
    height,
    values: output,
  };
}

// Names are drawn in one go, as Thai characters stack on each other
function splitText(text: string, spacing: number) {
  return spacing === 0
    ? [
        text,
      ]
    : [
        ...text,
      ];
}

export function drawText(
  text: string,
  style: TextStyle,
  position: TextPosition,
  width: number,
  height: number,
  margin: number,
  softness: number,
): TextTemplate {
  const { font, size, spacing = 0, lean = 0, bold = 0 } = style;
  const fullWidth = width + margin * 2;
  const fullHeight = height + margin * 2;
  const context = drawingContext(fullWidth, fullHeight);

  context.setTransform(
    1,
    0,
    -lean,
    1,
    margin + position.x,
    margin + position.baseline,
  );

  setFont(context, font, size);
  context.fillStyle = "#fff";
  context.strokeStyle = "#fff";
  context.lineJoin = "round";
  context.lineWidth = bold;

  const parts = splitText(text, spacing);
  const advances = parts.map((part) => context.measureText(part).width);

  const textWidth =
    advances.reduce((total, advance) => total + advance, 0) +
    spacing * (parts.length - 1);

  let x = position.align === "center" ? -textWidth / 2 : 0;

  for (const [index, part] of parts.entries()) {
    context.fillText(part, x, 0);

    if (bold > 0) {
      context.strokeText(part, x, 0);
    }

    x += advances[index] + spacing;
  }

  const { data } = context.getImageData(0, 0, fullWidth, fullHeight);
  const values = new Float32Array(fullWidth * fullHeight);

  for (let i = 0; i < values.length; i++) {
    values[i] = data[i * 4 + 3];
  }

  let ink: Ink = {
    width: fullWidth,
    height: fullHeight,
    values,
  };

  for (let pass = 0; pass < softness; pass++) {
    ink = soften(ink);
  }

  return {
    ...ink,
    text,
    margin,
  };
}

export function measureInk({ width, height, values }: Ink) {
  const minInk = values.reduce((max, value) => Math.max(max, value), 0) * 0.3;

  let first = width;
  let last = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (values[y * width + x] >= minInk) {
        first = Math.min(first, x);
        last = Math.max(last, x);
      }
    }
  }

  return Math.max(0, last - first + 1);
}

export function measureText(text: string, { font, size, bold = 0 }: TextStyle) {
  const context = drawingContext(1, 1);
  setFont(context, font, size);

  const { width, actualBoundingBoxLeft, actualBoundingBoxRight } =
    context.measureText(text);

  return {
    width,
    inkWidth: actualBoundingBoxLeft + actualBoundingBoxRight + bold,
  };
}

/** Normalized cross-correlation with the drawing moved by some pixels. */
function correlate(ink: Ink, template: TextTemplate, dx: number, dy: number) {
  const { width, height, values, ignored } = ink;

  let count = 0;
  let sumA = 0;
  let sumB = 0;
  let sumAB = 0;
  let sumAA = 0;
  let sumBB = 0;

  for (let y = 0; y < height; y++) {
    let i = y * width;

    let j = (y + template.margin - dy) * template.width + template.margin - dx;

    for (let x = 0; x < width; x++, i++, j++) {
      if (ignored?.[i]) {
        continue;
      }

      const a = values[i];
      const b = template.values[j];

      count++;
      sumA += a;
      sumB += b;
      sumAB += a * b;
      sumAA += a * a;
      sumBB += b * b;
    }
  }

  const varianceA = sumAA - (sumA * sumA) / count;
  const varianceB = sumBB - (sumB * sumB) / count;

  if (varianceA <= 1 || varianceB <= 1) {
    return 0;
  }

  return (sumAB - (sumA * sumB) / count) / Math.sqrt(varianceA * varianceB);
}

/** The best place for the drawing: every other pixel first, then around it. */
function matchTemplate(ink: Ink, template: TextTemplate) {
  const { margin } = template;

  let best: Shift = {
    x: 0,
    y: 0,
    score: 0,
  };

  function tryShift(x: number, y: number) {
    if (Math.abs(x) > margin || Math.abs(y) > margin) {
      return;
    }

    const score = correlate(ink, template, x, y);

    if (score > best.score) {
      best = {
        x,
        y,
        score,
      };
    }
  }

  for (let y = -margin; y <= margin; y += 2) {
    for (let x = -margin; x <= margin; x += 2) {
      tryShift(x, y);
    }
  }

  const { x, y } = best;

  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      tryShift(x + dx, y + dy);
    }
  }

  return best;
}

export function matchText(
  ink: Ink,
  templates: TextTemplate[],
): TextMatch | null {
  const scores = new Map<string, number>();

  for (const template of templates) {
    const { score } = matchTemplate(ink, template);

    scores.set(template.text, Math.max(score, scores.get(template.text) ?? 0));
  }

  const [best, second] = [
    ...scores,
  ].sort(([, a], [, b]) => b - a);

  if (!best) {
    return null;
  }

  const [text, score] = best;

  return {
    text,
    score,
    lead: score - (second?.[1] ?? 0),
    scores,
  };
}
