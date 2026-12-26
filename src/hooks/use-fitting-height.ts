import { useCallback, useLayoutEffect, useRef } from "react";

type FittingHeightOptions = {
  /** Space to leave below the element, in pixels */
  below: number;
  minHeight: number;
};

/** Keeps the element's end in view, also before a sticky one has reached its place. */
export function useFittingHeight<T extends HTMLElement>({
  below,
  minHeight,
}: FittingHeightOptions) {
  const ref = useRef<T>(null);

  const fit = useCallback(() => {
    const element = ref.current;

    if (element) {
      const available =
        window.innerHeight - element.getBoundingClientRect().top - below;

      element.style.maxHeight = `${Math.max(available, minHeight)}px`;
    }
  }, [
    below,
    minHeight,
  ]);

  // What's above the element can change with any render
  useLayoutEffect(fit);

  useLayoutEffect(() => {
    window.addEventListener("scroll", fit, {
      passive: true,
    });

    window.addEventListener("resize", fit);

    return () => {
      window.removeEventListener("scroll", fit);
      window.removeEventListener("resize", fit);
    };
  }, [
    fit,
  ]);

  return ref;
}
