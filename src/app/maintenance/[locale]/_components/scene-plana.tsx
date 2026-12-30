"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Plana } from "@/components/plana";
import type { PlanaExpression } from "@/lib/plana-expressions";
import { getPlanaLabels } from "@/lib/plana-labels";

export function ScenePlana({ expression }: { expression: PlanaExpression }) {
  const t = useTranslations();

  const [scale, setScale] = useState(0);

  const stageRef = useRef<HTMLDivElement>(null);
  const spriteRef = useRef<HTMLDivElement>(null);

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

      setScale(stageHeight / spriteHeight);
    }

    const observer = new ResizeObserver(fitToStage);

    observer.observe(stageRef.current);
    observer.observe(spriteRef.current);

    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={stageRef}
      className="absolute inset-x-0 top-560 -bottom-100 -z-10 flex items-end justify-center landscape:top-0 landscape:left-[34%]"
    >
      <div
        ref={spriteRef}
        className="shrink-0 origin-bottom"
        style={{
          transform: `scale(${scale})`,
        }}
      >
        <Plana
          displayScale={scale}
          expression={expression}
          inline
          labels={getPlanaLabels(t)}
        />
      </div>
    </div>
  );
}
