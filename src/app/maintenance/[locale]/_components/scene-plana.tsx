"use client";

import { useEffect, useRef, useState } from "react";
import { Plana } from "@/components/plana";
import { clamp } from "@/lib/math";
import type { PlanaExpression } from "@/lib/plana-expressions";

const MAX_RESOLUTION = 3;

export function ScenePlana({ expression }: { expression: PlanaExpression }) {
  const [scale, setScale] = useState(0);
  const [resolution, setResolution] = useState(1);

  const stageRef = useRef<HTMLDivElement>(null);
  const spriteRef = useRef<HTMLDivElement>(null);

  // Scaled with a transform because headpats are hit-tested in the canvas's
  // own pixels, which resizing it with CSS would throw off.
  useEffect(() => {
    if (!stageRef.current || !spriteRef.current) {
      return;
    }

    function fitToStage() {
      const stageHeight = stageRef.current?.offsetHeight;
      const spriteHeight = spriteRef.current?.offsetHeight;

      if (!stageHeight || !spriteHeight) {
        return;
      }

      const newScale = stageHeight / spriteHeight;

      setScale(newScale);
      setResolution(
        clamp(newScale * window.devicePixelRatio, 1, MAX_RESOLUTION),
      );
    }

    const observer = new ResizeObserver(fitToStage);

    observer.observe(stageRef.current);
    observer.observe(spriteRef.current);

    // The pixel ratio can change without the elements' sizes, like when the
    // window moves to another screen.
    window.addEventListener("resize", fitToStage);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fitToStage);
    };
  }, []);

  return (
    <div
      ref={stageRef}
      aria-hidden
      className="absolute inset-x-0 top-560 -bottom-100 -z-10 flex items-end justify-center landscape:top-0 landscape:left-[34%]"
    >
      <div
        ref={spriteRef}
        className="shrink-0 origin-bottom"
        style={{
          transform: `scale(${scale})`,
        }}
      >
        <Plana expression={expression} inline resolution={resolution} />
      </div>
    </div>
  );
}
