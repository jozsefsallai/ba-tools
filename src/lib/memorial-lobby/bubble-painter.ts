import type { MemorialLobbyScene } from "@/lib/game-data/contract";
import { GAME_FONTS, loadGameFont } from "@/lib/game-fonts";
import { SUBTITLE_FADE } from "@/lib/memorial-lobby/animations";
import {
  BUBBLE_EASE_IN,
  BUBBLE_EASE_OUT,
  BUBBLE_FADE,
  BUBBLE_TEXT_CLASS,
  type BubbleLayout,
  bubbleCorner,
  bubbleLayout,
  bubbleSize,
  bubbleTextStyle,
  TEXT_EASE_IN,
  TEXT_EASE_OUT,
  textLang,
} from "@/lib/memorial-lobby/bubble";
import { loadImage } from "@/lib/memorial-lobby/load";
import type {
  MemorialLobbySize,
  MemorialLobbySubtitle,
} from "@/lib/memorial-lobby/renderer";
import type {
  LobbySubtitle,
  LobbyTextLanguage,
} from "@/lib/memorial-lobby/voice";

type Glyph = {
  text: string;
  x: number;
  y: number;
};

type TextBlock = {
  size: MemorialLobbySize;
  glyphs: Glyph[];
  font: string;
  color: string;
};

type Fading = {
  shownAt: number;
  hiddenAt: number | null;
};

type PaintedText = Fading & {
  block: TextBlock;
};

type PaintedBubble = Fading & {
  key: string;
  layout: BubbleLayout;
  text: PaintedText;
  nextText: TextBlock | null;
};

type Ease = (progress: number) => number;

function opacityAt(
  { shownAt, hiddenAt }: Fading,
  time: number,
  seconds: number,
  easeIn: Ease,
  easeOut: Ease,
) {
  const until = Math.min(time, hiddenAt ?? time);
  const shown = easeIn(Math.min(1, Math.max(0, (until - shownAt) / seconds)));

  if (hiddenAt === null) {
    return shown;
  }

  return shown * (1 - easeOut(Math.min(1, (time - hiddenAt) / seconds)));
}

/**
 * Lays out a bubble's text with a hidden element styled like the page's, so
 * lines break in the same places.
 */
function layOutText(
  layout: BubbleLayout,
  { text, language }: LobbySubtitle,
  context: CanvasRenderingContext2D,
): TextBlock {
  const element = document.createElement("p");
  const node = document.createTextNode(text);

  element.className = BUBBLE_TEXT_CLASS;
  element.lang = textLang(language);
  element.ariaHidden = "true";

  Object.assign(
    element.style,
    bubbleTextStyle(layout, GAME_FONTS[language].family),
    {
      position: "fixed",
      top: "0",
      left: "0",
      visibility: "hidden",
    },
  );

  element.append(node);
  document.body.append(element);

  const { fontSize, fontFamily, color } = element.style;
  const font = `${fontSize} ${fontFamily}`;

  context.font = font;

  const ascent = context.measureText(text).fontBoundingBoxAscent;
  const origin = element.getBoundingClientRect();
  const range = document.createRange();
  const glyphs: Glyph[] = [];

  // Keeps characters and the marks combined with them together.
  const segmenter = new Intl.Segmenter(undefined, {
    granularity: "grapheme",
  });

  // One by one, as not every browser has letter spacing on canvases.
  for (const { segment, index } of segmenter.segment(text)) {
    range.setStart(node, index);
    range.setEnd(node, index + segment.length);

    const rect = range.getBoundingClientRect();

    if (segment.trim()) {
      glyphs.push({
        text: segment,
        x: rect.left - origin.left,
        y: rect.top - origin.top + ascent,
      });
    }
  }

  const size = {
    width: element.offsetWidth,
    height: element.offsetHeight,
  };

  element.remove();

  return {
    size,
    glyphs,
    font,
    color,
  };
}

function drawArt(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  { slice, borders, flipX, flipY }: BubbleLayout,
  { width, height }: MemorialLobbySize,
) {
  const [top, right, bottom, left] = slice;
  const [borderTop, borderRight, borderBottom, borderLeft] = borders;

  const columns = [
    0,
    left,
    image.naturalWidth - right,
    image.naturalWidth,
  ];

  const rows = [
    0,
    top,
    image.naturalHeight - bottom,
    image.naturalHeight,
  ];

  const xs = [
    0,
    borderLeft,
    width - borderRight,
    width,
  ];

  const ys = [
    0,
    borderTop,
    height - borderBottom,
    height,
  ];

  context.save();
  context.translate(flipX ? width : 0, flipY ? height : 0);
  context.scale(flipX ? -1 : 1, flipY ? -1 : 1);

  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 3; column++) {
      const drawnWidth = xs[column + 1] - xs[column];
      const drawnHeight = ys[row + 1] - ys[row];

      if (drawnWidth > 0 && drawnHeight > 0) {
        context.drawImage(
          image,
          columns[column],
          rows[row],
          columns[column + 1] - columns[column],
          rows[row + 1] - rows[row],
          xs[column],
          ys[row],
          drawnWidth,
          drawnHeight,
        );
      }
    }
  }

  context.restore();
}

function createContext({ width, height }: MemorialLobbySize) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas is not supported");
  }

  context.imageSmoothingQuality = "high";

  return context;
}

export class BubblePainter {
  private bubbles: PaintedBubble[] = [];
  private images = new Map<string, HTMLImageElement>();

  private scratch: CanvasRenderingContext2D;

  constructor(
    private places: MemorialLobbyScene["bubbles"],
    private container: MemorialLobbySize,
  ) {
    this.scratch = createContext(container);
  }

  async load(languages: Iterable<LobbyTextLanguage>) {
    const art = [
      false,
      true,
    ].map((think) => bubbleLayout(this.places, think, this.container).image);

    await Promise.all([
      ...art.map(async (url) => {
        this.images.set(url, await loadImage(url));
      }),
      ...Array.from(languages, (language) =>
        loadGameFont(GAME_FONTS[language]),
      ),
    ]);
  }

  show(
    play: MemorialLobbySubtitle["play"],
    subtitle: LobbySubtitle,
    time: number,
  ) {
    const key = `${play}-${subtitle.think}`;
    const current = this.current;
    const layout = bubbleLayout(this.places, subtitle.think, this.container);
    const block = layOutText(layout, subtitle, this.scratch);

    if (current?.key === key) {
      current.text.hiddenAt ??= time;
      current.nextText = block;

      return;
    }

    this.hide(time);

    this.bubbles.push({
      key,
      layout,
      text: {
        block,
        shownAt: time,
        hiddenAt: null,
      },
      nextText: null,
      shownAt: time,
      hiddenAt: null,
    });
  }

  hide(time: number) {
    const { current } = this;

    if (current) {
      current.hiddenAt = time;
      current.text.hiddenAt ??= time;
      current.nextText = null;
    }
  }

  draw(context: CanvasRenderingContext2D, time: number) {
    this.bubbles = this.bubbles.filter(
      ({ hiddenAt }) => hiddenAt === null || time < hiddenAt + BUBBLE_FADE,
    );

    for (const bubble of this.bubbles) {
      this.drawBubble(context, bubble, time);
    }
  }

  private get current() {
    return this.bubbles.find(({ hiddenAt }) => hiddenAt === null);
  }

  private drawBubble(
    context: CanvasRenderingContext2D,
    bubble: PaintedBubble,
    time: number,
  ) {
    const { text, nextText, layout } = bubble;

    if (
      nextText &&
      text.hiddenAt !== null &&
      time >= text.hiddenAt + SUBTITLE_FADE
    ) {
      bubble.text = {
        block: nextText,
        shownAt: text.hiddenAt + SUBTITLE_FADE,
        hiddenAt: null,
      };

      bubble.nextText = null;
    }

    const { scratch, container } = this;
    const { block } = bubble.text;
    const size = bubbleSize(layout, block.size);
    const corner = bubbleCorner(layout, size, container);
    const image = this.images.get(layout.image);

    scratch.clearRect(0, 0, container.width, container.height);
    scratch.globalAlpha = 1;

    if (image) {
      drawArt(scratch, image, layout, size);
    }

    scratch.globalAlpha = opacityAt(
      bubble.text,
      time,
      SUBTITLE_FADE,
      TEXT_EASE_IN,
      TEXT_EASE_OUT,
    );

    scratch.font = block.font;
    scratch.fillStyle = block.color;

    for (const glyph of block.glyphs) {
      scratch.fillText(
        glyph.text,
        layout.text.left + glyph.x,
        layout.text.top + glyph.y,
      );
    }

    context.globalAlpha = opacityAt(
      bubble,
      time,
      BUBBLE_FADE,
      BUBBLE_EASE_IN,
      BUBBLE_EASE_OUT,
    );

    context.drawImage(
      scratch.canvas,
      container.width / 2 + corner.x - (corner.isLeft ? 0 : size.width),
      container.height / 2 + corner.y - (corner.isTop ? 0 : size.height),
    );

    context.globalAlpha = 1;
  }
}
