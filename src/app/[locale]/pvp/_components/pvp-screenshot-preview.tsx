"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import type { PvpOcrReading, PvpPixelImage } from "@/lib/pvp";
import { drawPvpPixels } from "@/lib/pvp/canvas";

export function PvpCropPreview({ image }: { image: PvpPixelImage }) {
  const t = useTranslations();

  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;

    if (canvas) {
      drawPvpPixels(canvas, image);
    }
  }, [
    image,
  ]);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={t("tools.pvp.reportImport.screenshotCrop")}
      className="h-auto max-w-full self-start rounded border"
    />
  );
}

export function PvpOcrReadings({ readings }: { readings?: PvpOcrReading[] }) {
  const t = useTranslations();

  if (!readings || readings.length < 2) {
    return null;
  }

  return (
    <details className="text-xs">
      <summary className="cursor-pointer">
        {t("tools.pvp.reportImport.otherReadings")}
      </summary>

      <ul className="mt-2 flex flex-col gap-2">
        {readings.map((reading, index) => (
          <li key={index}>
            <pre className="whitespace-pre-wrap break-words">
              {reading.rawText || t("tools.pvp.reportImport.unreadable")}
            </pre>

            <span className="text-muted-foreground">
              {reading.confidence.toFixed(1)} · {reading.language} ·{" "}
              {reading.preprocessing}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
