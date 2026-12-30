"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Plana } from "@/components/plana";
import { clamp } from "@/lib/math";
import type { PlanaExpression } from "@/lib/plana-expressions";
import { getPlanaLabels } from "@/lib/plana-labels";
import { PLANA_HEIGHT, PLANA_WIDTH } from "@/lib/plana-size";
import { cn } from "@/lib/utils";

const MIN_SCALE = 0.6;
const MAX_SCALE = 1.4;

function getCompanionScale(width: number, height: number) {
  const fit = Math.min(
    width / (PLANA_WIDTH * 0.8),
    height / (PLANA_HEIGHT * 0.9),
  );

  return clamp(fit, MIN_SCALE, MAX_SCALE);
}

export function PlanaCompanion({
  expression,
  visible,
}: {
  expression: PlanaExpression;
  visible: boolean;
}) {
  const t = useTranslations();

  // Null while the panel is hidden, so that she isn't loaded or drawn then.
  const [scale, setScale] = useState<number | null>(null);

  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const panel = panelRef.current;

    if (!panel) {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      const { height, width } = entry.contentRect;

      setScale(
        width === 0 || height === 0 ? null : getCompanionScale(width, height),
      );
    });

    observer.observe(panel);

    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div
      className={cn(
        "relative hidden min-h-0 w-[300px] shrink-0 overflow-hidden border-l bg-gradient-to-b from-background to-muted/50 xl:w-[400px]",
        visible && "lg:block",
      )}
      ref={panelRef}
    >
      {visible && scale !== null && (
        <div className="absolute inset-x-0 bottom-0 flex justify-center">
          <div
            style={{
              transform: `translateY(8%) scale(${scale})`,
              transformOrigin: "bottom center",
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
      )}
    </div>
  );
}
