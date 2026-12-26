"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Rect } from "@/lib/inventory-scan/types";
import { cn } from "@/lib/utils";

type ViewableScreenshot = {
  id: string;
  name: string;
  url: string;
  /** The size that `rect` is relative to */
  result?: Pick<Rect, "width" | "height"> | null;
};

export type ViewedScreenshot = {
  id: string;
  rect?: Rect;
};

type ScreenshotViewerProps = {
  screenshots: ViewableScreenshot[];
  viewed: ViewedScreenshot | null;
  onView: (viewed: ViewedScreenshot | null) => void;
  aside?: ReactNode;
};

export function ScreenshotViewer({
  screenshots,
  viewed,
  onView,
  aside,
}: ScreenshotViewerProps) {
  const t = useTranslations();

  const [actualSize, setActualSize] = useState(false);

  const index = screenshots.findIndex(({ id }) => id === viewed?.id);
  const screenshot = screenshots[index];
  const size = screenshot?.result;
  const rect = viewed?.rect;

  function step(by: number) {
    const next = screenshots[index + by];

    if (next) {
      onView({
        id: next.id,
      });
    }
  }

  return (
    <Dialog
      open={screenshot !== undefined}
      onOpenChange={(open) => {
        if (!open) {
          onView(null);
          setActualSize(false);
        }
      }}
    >
      {screenshot && (
        <DialogContent
          className="flex w-fit max-w-[calc(100%-1rem)] flex-col gap-3 p-3 sm:max-w-[calc(100%-3rem)]"
          onKeyDown={(event) => {
            // The arrow keys move the cursor there
            if (event.target instanceof HTMLInputElement) {
              return;
            }

            if (event.key === "ArrowLeft") {
              step(-1);
            } else if (event.key === "ArrowRight") {
              step(1);
            }
          }}
        >
          <div className="flex min-w-0 items-center gap-2 pr-8">
            <Button
              variant="outline"
              size="icon-sm"
              disabled={index === 0}
              aria-label={t("tools.inventoryScanner.viewer.previous")}
              onClick={() => step(-1)}
            >
              <ChevronLeftIcon />
            </Button>

            <Button
              variant="outline"
              size="icon-sm"
              disabled={index === screenshots.length - 1}
              aria-label={t("tools.inventoryScanner.viewer.next")}
              onClick={() => step(1)}
            >
              <ChevronRightIcon />
            </Button>

            <DialogDescription className="shrink-0 tabular-nums">
              {t("tools.inventoryScanner.viewer.position", {
                index: index + 1,
                total: screenshots.length,
              })}
            </DialogDescription>

            <DialogTitle className="truncate text-sm leading-normal font-medium">
              {screenshot.name}
            </DialogTitle>
          </div>

          <div
            className={cn(
              "flex max-h-[calc(100svh-7rem)] flex-col gap-3",
              aside && "md:landscape:flex-row md:landscape:gap-4",
            )}
          >
            <div
              className={cn(
                "min-w-0 overflow-auto rounded-md",
                aside &&
                  "max-h-[45svh] shrink-0 md:landscape:max-h-full md:landscape:shrink",
              )}
            >
              <button
                type="button"
                aria-label={t(
                  actualSize
                    ? "tools.inventoryScanner.viewer.fit"
                    : "tools.inventoryScanner.viewer.actualSize",
                )}
                onClick={() => setActualSize((current) => !current)}
                className={cn(
                  "relative block w-fit overflow-hidden",
                  actualSize ? "cursor-zoom-out" : "cursor-zoom-in",
                )}
              >
                <img
                  src={screenshot.url}
                  alt={screenshot.name}
                  className={cn(
                    "block",
                    actualSize
                      ? "max-w-none"
                      : "max-h-[calc(100svh-7rem)] max-w-[calc(100vw-5rem)]",
                    !actualSize &&
                      aside &&
                      "max-h-[45svh] md:landscape:max-h-[calc(100svh-7rem)] md:landscape:max-w-[calc(100vw-26rem)]",
                  )}
                />

                {rect && size && (
                  <span
                    aria-hidden
                    className="absolute rounded-md outline-3 outline-amber-400"
                    style={{
                      left: `${(rect.x / size.width) * 100}%`,
                      top: `${(rect.y / size.height) * 100}%`,
                      width: `${(rect.width / size.width) * 100}%`,
                      height: `${(rect.height / size.height) * 100}%`,
                      boxShadow: "0 0 0 9999px rgb(0 0 0 / 0.5)",
                    }}
                  />
                )}
              </button>
            </div>

            {aside && (
              <div className="mx-auto flex min-h-0 w-full max-w-md flex-col gap-2 md:landscape:mx-0 md:landscape:w-80 md:landscape:shrink-0">
                {aside}
              </div>
            )}
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
