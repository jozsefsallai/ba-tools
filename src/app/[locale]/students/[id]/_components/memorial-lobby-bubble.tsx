"use client";

import { AnimatePresence, motion, useIsPresent } from "motion/react";
import {
  type CSSProperties,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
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
import type { MemorialLobbySize } from "@/lib/memorial-lobby/renderer";
import type { LobbySubtitle } from "@/lib/memorial-lobby/voice";

type MemorialLobbyBubbleProps = {
  subtitle: LobbySubtitle | null;
  bubbleKey: string;
  textKey: string;
  places: MemorialLobbyScene["bubbles"];
  containerRef: RefObject<HTMLElement | null>;
};

type BubbleProps = {
  subtitle: LobbySubtitle;
  textKey: string;
  places: MemorialLobbyScene["bubbles"];
  container: MemorialLobbySize;
};

type BubbleTextProps = {
  subtitle: LobbySubtitle;
  layout: BubbleLayout;
  onResize: (size: MemorialLobbySize) => void;
};

function bubblePosition(
  layout: BubbleLayout,
  size: MemorialLobbySize | null,
  container: MemorialLobbySize,
): CSSProperties {
  const { x, y, isLeft, isTop } = bubbleCorner(layout, size, container);

  return {
    ...(isLeft
      ? {
          left: x,
        }
      : {
          right: -x,
        }),
    ...(isTop
      ? {
          top: y,
        }
      : {
          bottom: -y,
        }),
  };
}

function BubbleText({
  subtitle: { text, language },
  layout,
  onResize,
}: BubbleTextProps) {
  const ref = useRef<HTMLParagraphElement>(null);

  const font = GAME_FONTS[language];

  useEffect(() => {
    loadGameFont(font).catch((err) => {
      console.error("Failed to load a bubble's font", err);
    });
  }, [
    font,
  ]);

  useLayoutEffect(() => {
    const element = ref.current;

    if (!element) {
      return;
    }

    function measure() {
      if (element) {
        onResize({
          width: element.offsetWidth,
          height: element.offsetHeight,
        });
      }
    }

    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(element);

    return () => observer.disconnect();
  }, [
    onResize,
  ]);

  return (
    <motion.p
      ref={ref}
      lang={textLang(language)}
      initial={{
        opacity: 0,
      }}
      animate={{
        opacity: 1,
        transition: {
          duration: SUBTITLE_FADE,
          ease: TEXT_EASE_IN,
        },
      }}
      exit={{
        opacity: 0,
        transition: {
          duration: SUBTITLE_FADE,
          ease: TEXT_EASE_OUT,
        },
      }}
      className={BUBBLE_TEXT_CLASS}
      style={{
        ...bubbleTextStyle(layout, font.family),
        top: layout.text.top,
        left: layout.text.left,
      }}
    >
      {text}
    </motion.p>
  );
}

function Bubble({ subtitle, textKey, places, container }: BubbleProps) {
  const isPresent = useIsPresent();

  const [textSize, setTextSize] = useState<MemorialLobbySize | null>(null);

  const layout = bubbleLayout(places, subtitle.think, container);
  const size = textSize && bubbleSize(layout, textSize);

  return (
    <motion.div
      initial={{
        opacity: 0,
      }}
      animate={{
        opacity: 1,
        transition: {
          duration: BUBBLE_FADE,
          ease: BUBBLE_EASE_IN,
        },
      }}
      exit={{
        opacity: 0,
        transition: {
          duration: BUBBLE_FADE,
          ease: BUBBLE_EASE_OUT,
        },
      }}
      className="absolute"
      style={{
        ...bubblePosition(layout, size, container),
        ...size,
      }}
    >
      <div
        className="absolute inset-0"
        style={{
          borderStyle: "solid",
          borderWidth: layout.borders.map((b) => `${b}px`).join(" "),
          borderImage: `url("${layout.image}") ${layout.slice.join(" ")} fill`,
          scale: `${layout.flipX ? -1 : 1} ${layout.flipY ? -1 : 1}`,
        }}
      />

      <AnimatePresence mode="wait">
        {isPresent && (
          <BubbleText
            key={textKey}
            subtitle={subtitle}
            layout={layout}
            onResize={setTextSize}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export function MemorialLobbyBubble({
  subtitle,
  bubbleKey,
  textKey,
  places,
  containerRef,
}: MemorialLobbyBubbleProps) {
  const [container, setContainer] = useState<MemorialLobbySize | null>(null);

  useLayoutEffect(() => {
    const element = containerRef.current;

    if (!element) {
      return;
    }

    const observer = new ResizeObserver(() => {
      setContainer({
        width: element.clientWidth,
        height: element.clientHeight,
      });
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, [
    containerRef,
  ]);

  if (!container?.width) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute top-1/2 left-1/2 size-0"
    >
      <AnimatePresence>
        {subtitle && (
          <Bubble
            key={bubbleKey}
            subtitle={subtitle}
            textKey={textKey}
            places={places}
            container={container}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
