import { useLayoutEffect, useRef, useState } from "react";

/** Goes by the element's width, as the sidebar takes a part of the window's. */
export function useIsWide<T extends HTMLElement>(minWidth: number) {
  const ref = useRef<T>(null);

  const [wide, setWide] = useState(false);

  useLayoutEffect(() => {
    const element = ref.current;

    if (!element) {
      return;
    }

    const observer = new ResizeObserver(() =>
      setWide(element.clientWidth >= minWidth),
    );

    observer.observe(element);
    setWide(element.clientWidth >= minWidth);

    return () => observer.disconnect();
  }, [
    minWidth,
  ]);

  return [
    ref,
    wide,
  ] as const;
}
