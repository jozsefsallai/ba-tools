import { cubicBezier, easeIn, easeInOut } from "motion/react";
import talkBubble from "@/assets/images/memorial-lobby/talk-bubble.png";
import thinkBubble from "@/assets/images/memorial-lobby/think-bubble.png";
import type {
  MemorialLobbyBubble as BubblePlace,
  MemorialLobbyScene,
} from "@/lib/game-data/contract";
import type { MemorialLobbySize } from "@/lib/memorial-lobby/renderer";
import type { LobbyTextLanguage } from "@/lib/memorial-lobby/voice";

// Everything here is in pixels of the game's own screen, and scaled along
// with the lobby. The bubble's edges are rounded to the page's (or a video's)
// pixels, or the pieces of its art would have seams between them.
const SCREEN = {
  width: 2732,
  height: 2048,
};

const FONT_SIZE = 52;
const LINE_HEIGHT = 68;
const LETTER_SPACING = -2;
const MAX_TEXT_WIDTH = 740;
const TEXT_COLOR = "#3e444a";

// The game puts a line's spacing below it instead of around it.
const TEXT_OFFSET = -(LINE_HEIGHT - FONT_SIZE) / 2;

const MIN_FONT_SIZE = 12;

const EDGE_MARGIN = 8;

// Fades are in seconds, measured on a recording of the game.
export const BUBBLE_FADE = 0.4;
export const BUBBLE_EASE_IN = easeInOut;
export const BUBBLE_EASE_OUT = easeIn;
export const TEXT_EASE_IN = cubicBezier(0.32, 0, 0.67, 0);
export const TEXT_EASE_OUT = cubicBezier(0.33, 1, 0.68, 1);

export const BUBBLE_TEXT_CLASS =
  "absolute w-max text-left font-normal whitespace-pre-line";

const DEFAULT_PLACE: BubblePlace = {
  x: 270,
  y: 10,
  corner: "top-left",
  tail: "top-left",
};

// `slice` cuts the art into corners and edges (top, right, bottom, left).
// `padding` is the room between the bubble's edges and its text, including
// the art's shadow: on the tail's side and across from it, then above and
// below the text for a tail at the top and at the bottom.
const BUBBLES = {
  talk: {
    image: talkBubble.src,
    slice: [
      84,
      50,
      60,
      80,
    ],
    padding: {
      tail: 79,
      side: 59,
      tailTop: [
        45,
        44,
      ],
      tailBottom: [
        54,
        35,
      ],
    },
  },
  think: {
    image: thinkBubble.src,
    slice: [
      85,
      50,
      55,
      130,
    ],
    padding: {
      tail: 130,
      side: 52,
      tailTop: [
        43,
        47,
      ],
      tailBottom: [
        57,
        33,
      ],
    },
  },
};

export type BubbleLayout = ReturnType<typeof bubbleLayout>;

function bubblePadding({ tail }: BubblePlace, think: boolean, scale: number) {
  const { padding } = think ? BUBBLES.think : BUBBLES.talk;
  const tailLeft = tail.endsWith("left");

  const [top, bottom] = tail.startsWith("top")
    ? padding.tailTop
    : padding.tailBottom;

  return {
    top: top * scale,
    bottom: bottom * scale,
    left: (tailLeft ? padding.tail : padding.side) * scale,
    right: (tailLeft ? padding.side : padding.tail) * scale,
  };
}

function fitOffset(start: number, size: number, containerSize: number) {
  const limit = containerSize / 2 - EDGE_MARGIN;

  if (start + size > limit) {
    return Math.max(limit - size, -limit) - start;
  }

  return Math.max(-limit - start, 0);
}

export function bubbleLayout(
  places: MemorialLobbyScene["bubbles"],
  think: boolean,
  container: MemorialLobbySize,
) {
  const place = (think ? places?.think : places?.talk) ?? DEFAULT_PLACE;
  const { image, slice } = think ? BUBBLES.think : BUBBLES.talk;

  const sceneScale = Math.max(
    container.width / SCREEN.width,
    container.height / SCREEN.height,
  );

  const scale = Math.max(sceneScale, MIN_FONT_SIZE / FONT_SIZE);
  const padding = bubblePadding(place, think, scale);

  return {
    place,
    sceneScale,
    image,
    slice,
    borders: slice.map((s) => Math.round(s * scale)),
    flipX: !place.tail.endsWith("left"),
    flipY: !place.tail.startsWith("top"),
    padding,
    text: {
      left: padding.left,
      top: padding.top + TEXT_OFFSET * scale,
      maxWidth: Math.min(
        MAX_TEXT_WIDTH * scale,
        container.width - padding.left - padding.right - EDGE_MARGIN * 2,
      ),
      scale,
    },
  };
}

export function bubbleSize(
  { padding }: BubbleLayout,
  text: MemorialLobbySize,
): MemorialLobbySize {
  return {
    width: Math.round(text.width + padding.left + padding.right),
    height: Math.round(text.height + padding.top + padding.bottom),
  };
}

export function bubbleCorner(
  { place, sceneScale }: BubbleLayout,
  size: MemorialLobbySize | null,
  container: MemorialLobbySize,
) {
  const width = size?.width ?? 0;
  const height = size?.height ?? 0;

  const x = place.x * sceneScale;
  const y = -place.y * sceneScale;

  const isLeft = place.corner.endsWith("left");
  const isTop = place.corner.startsWith("top");

  return {
    x: Math.round(
      x + fitOffset(isLeft ? x : x - width, width, container.width),
    ),
    y: Math.round(
      y + fitOffset(isTop ? y : y - height, height, container.height),
    ),
    isLeft,
    isTop,
  };
}

export function bubbleTextStyle(
  { text: { maxWidth, scale } }: BubbleLayout,
  fontFamily: string,
) {
  return {
    maxWidth: `${maxWidth}px`,
    color: TEXT_COLOR,
    fontFamily: `"${fontFamily}", sans-serif`,
    fontSize: `${FONT_SIZE * scale}px`,
    lineHeight: `${LINE_HEIGHT * scale}px`,
    letterSpacing: `${LETTER_SPACING * scale}px`,
    fontKerning: "none",
  } as const;
}

export function textLang(language: LobbyTextLanguage) {
  return language === "jp" ? "ja" : language;
}
