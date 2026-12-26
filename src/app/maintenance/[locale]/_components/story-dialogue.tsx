"use client";

import { useEffect, useState } from "react";

const TYPING_INTERVAL_MS = 28;

type StoryDialogueProps = {
  name: string;
  affiliation: string;
  text: string;
  nextLabel: string;
  onNext: () => void;
};

export function StoryDialogue({
  name,
  affiliation,
  text,
  nextLabel,
  onNext,
}: StoryDialogueProps) {
  const [typedLength, setTypedLength] = useState(text.length);

  const isTyping = typedLength < text.length;

  useEffect(() => {
    if (!isTyping) {
      return;
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTypedLength(text.length);
      return;
    }

    const interval = setInterval(() => {
      setTypedLength((length) => length + 1);
    }, TYPING_INTERVAL_MS);

    return () => {
      clearInterval(interval);
    };
  }, [
    isTyping,
    text,
  ]);

  function handleClick() {
    if (isTyping) {
      setTypedLength(text.length);
      return;
    }

    setTypedLength(0);
    onNext();
  }

  return (
    <section className="story-text relative bg-[linear-gradient(to_bottom,rgb(17_37_54/0),rgb(17_37_54/0.75)_--spacing(135),rgb(17_37_54/0.86)_--spacing(225))] px-44 pt-95 text-white landscape:px-186">
      <p className="flex items-baseline gap-13 border-b-[length:--spacing(3)] border-white/50 pb-6 leading-[1.25] font-bold">
        <span className="text-[length:--spacing(57)]">{name}</span>

        <span className="text-[length:--spacing(41)] text-[#7accf9]">
          {affiliation}
        </span>
      </p>

      <p className="min-h-320 pt-17 pb-90 text-[length:--spacing(41)] leading-[1.4] landscape:min-h-236">
        <span aria-live="polite" className="sr-only">
          {text}
        </span>

        <span aria-hidden>
          {text.slice(0, typedLength)}

          <span className="invisible">{text.slice(typedLength)}</span>
        </span>
      </p>

      <button
        type="button"
        aria-label={nextLabel}
        className="absolute inset-x-0 top-60 bottom-0 cursor-pointer outline-none focus-visible:ring-[3px] focus-visible:ring-[#7accf9] focus-visible:ring-inset"
        onClick={handleClick}
      >
        {!isTyping && (
          <svg
            aria-hidden
            viewBox="0 0 27 18"
            className="absolute right-44 bottom-40 w-30 fill-[#4fd3e6] story-arrow landscape:right-133 landscape:bottom-64"
          >
            <path d="M0 0h27L13.5 18z" />
          </svg>
        )}
      </button>
    </section>
  );
}
