import { useLayoutEffect, useRef } from "react";

type Anchor = {
  element: HTMLElement;
  top: number;
};

export function useScrollAnchor(content: unknown) {
  const anchor = useRef<Anchor | null>(null);

  useLayoutEffect(() => {
    const kept = anchor.current;

    anchor.current = null;

    if (!kept?.element.isConnected) {
      return;
    }

    window.scrollBy({
      top: kept.element.getBoundingClientRect().top - kept.top,
      behavior: "instant",
    });
  }, [
    content,
  ]);

  return function keepInPlace(element: HTMLElement) {
    anchor.current = {
      element,
      top: element.getBoundingClientRect().top,
    };
  };
}
