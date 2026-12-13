import type { PixelImage } from "@/lib/recruitment-scan/types";

// How dark a pixel of the text is, at least, out of 255
const INK = 128;

// A character at least this much of the line's height can be a digit
const MIN_DIGIT_HEIGHT = 0.6;

// Strokes that a line through a character crosses: a digit has up to two from
// side to side and three from top to bottom, and the characters of Chinese,
// Japanese and Korean words have more. A few lines can cross more where
// strokes are blurred
const MAX_DIGIT_ROW_STROKES = 2;
const MAX_DIGIT_COLUMN_STROKES = 3;
const BLUR_SHARE = 0.15;

type LineStrokes = ReturnType<typeof strokesIn>;

type Piece = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

/** The strokes along a line through a character, and the longest one. */
function strokesIn(ink: (index: number) => boolean, length: number) {
  let strokes = 0;
  let longest = 0;
  let middle = 0;
  let run = 0;

  for (let index = 0; index <= length; index++) {
    if (index < length && ink(index)) {
      run++;
      continue;
    }

    if (run > 0) {
      strokes++;

      if (run > longest) {
        longest = run;
        middle = index - run / 2;
      }
    }

    run = 0;
  }

  return {
    strokes,
    longest,
    middle,
  };
}

/** The share of lines that cross more than `strokes` strokes. */
function over(lines: LineStrokes[], strokes: number) {
  return lines.filter((line) => line.strokes > strokes).length / lines.length;
}

/**
 * The number in a line of text whose words are in Chinese, Japanese or Korean,
 * like "合計93回！", on its own. The OCR only knows English, and reads those
 * words as more digits.
 *
 * Null when the line has no such words, or no number is found in it.
 */
export function cutNumber(text: PixelImage): PixelImage | null {
  const { width, height, pixels } = text;

  function ink(x: number, y: number) {
    return pixels[(y * width + x) * 4] < INK;
  }

  // The line's parts between empty columns: characters, or halves of them
  const pieces: Piece[] = [];
  let lineTop = height;
  let lineBottom = -1;

  for (let x = 0; x < width; x++) {
    let top = -1;
    let bottom = -1;

    for (let y = 0; y < height; y++) {
      if (ink(x, y)) {
        top = top < 0 ? y : top;
        bottom = y;
      }
    }

    if (top < 0) {
      continue;
    }

    const piece = pieces.at(-1);

    if (piece && piece.right === x - 1) {
      piece.right = x;
      piece.top = Math.min(piece.top, top);
      piece.bottom = Math.max(piece.bottom, bottom);
    } else {
      pieces.push({
        left: x,
        right: x,
        top,
        bottom,
      });
    }

    lineTop = Math.min(lineTop, top);
    lineBottom = Math.max(lineBottom, bottom);
  }

  const lineHeight = lineBottom - lineTop + 1;

  function describe(piece: Piece) {
    const pieceWidth = piece.right - piece.left + 1;
    const pieceHeight = piece.bottom - piece.top + 1;

    const rows = Array.from(
      {
        length: pieceHeight,
      },
      (_, row) =>
        strokesIn((x) => ink(piece.left + x, piece.top + row), pieceWidth),
    );

    const columns = Array.from(
      {
        length: pieceWidth,
      },
      (_, column) =>
        strokesIn((y) => ink(piece.left + column, piece.top + y), pieceHeight),
    );

    // A digit is drawn in one piece, unlike "!" or the dots of a character
    const apart = rows.some((row) => row.strokes === 0);

    // "十", the right half of "計", is as simple as a digit: one line across
    // the middle of one line down. The line down a "1" is at its side
    const bar = rows.findIndex((row) => row.longest >= pieceWidth * 0.85);

    const cross =
      bar > pieceHeight * 0.15 &&
      bar < pieceHeight * 0.7 &&
      rows.every(
        (row, index) =>
          row.strokes <= 1 &&
          (Math.abs(index - bar) < pieceHeight * 0.2 ||
            (row.longest < pieceWidth * 0.5 &&
              Math.abs(row.middle - pieceWidth / 2) < pieceWidth * 0.2)),
      );

    return {
      complex: over(columns, MAX_DIGIT_COLUMN_STROKES) > BLUR_SHARE,
      digit:
        !apart &&
        !cross &&
        pieceHeight >= lineHeight * MIN_DIGIT_HEIGHT &&
        over(rows, MAX_DIGIT_ROW_STROKES) <= BLUR_SHARE &&
        over(columns, MAX_DIGIT_COLUMN_STROKES) <= BLUR_SHARE,
    };
  }

  const described = pieces.map(describe);

  if (!described.some(({ complex }) => complex)) {
    return null;
  }

  // The first characters in a row that can be digits are the number
  const first = described.findIndex(({ digit }) => digit);

  if (first < 0) {
    return null;
  }

  let last = first;

  while (described[last + 1]?.digit) {
    last++;
  }

  const margin = Math.round(lineHeight / 2);
  const left = pieces[first].left;
  const cutWidth = pieces[last].right - left + 1 + margin * 2;
  const cut = new Uint8ClampedArray(cutWidth * height * 4).fill(255);

  for (let y = 0; y < height; y++) {
    for (let x = left; x <= pieces[last].right; x++) {
      const from = (y * width + x) * 4;
      const to = (y * cutWidth + x - left + margin) * 4;

      cut[to] = pixels[from];
      cut[to + 1] = pixels[from + 1];
      cut[to + 2] = pixels[from + 2];
    }
  }

  return {
    width: cutWidth,
    height,
    pixels: cut,
  };
}
