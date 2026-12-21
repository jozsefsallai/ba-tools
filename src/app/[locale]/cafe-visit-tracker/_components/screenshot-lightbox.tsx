"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useStudents } from "@/hooks/use-students";
import {
  PORTRAIT_LEAN,
  type Region,
  type ScannedVisitor,
} from "@/lib/cafe-visit-scan/types";
import { cn } from "@/lib/utils";

const VISITOR_COLOR = "#e2559f";
const UNCERTAIN_COLOR = "#e6a800";

const PORTRAIT_SKEW = `skewX(${(-Math.atan(PORTRAIT_LEAN) * 180) / Math.PI}deg)`;

export type LightboxScreenshot = {
  id: string;
  number: number;
  url: string;
  name: string;
  visitors: ScannedVisitor[] | null;
  studentIds: (string | null)[];
};

type VisitorHighlightProps = {
  visitor: ScannedVisitor;
  studentId: string | null;
};

type ScreenshotLightboxProps = {
  screenshots: LightboxScreenshot[];
  viewing: string | null;
  onViewingChange: (id: string | null) => void;
};

type TagProps = {
  className?: string;
  children: ReactNode;
};

function place({ left, top, width, height }: Region) {
  return {
    left: `${left * 100}%`,
    top: `${top * 100}%`,
    width: `${width * 100}%`,
    height: `${height * 100}%`,
  };
}

function Tag({ className, children }: TagProps) {
  return (
    <span
      className={cn(
        "absolute rounded-sm bg-neutral-950/85 px-[0.4em] py-[0.1em] leading-tight font-medium whitespace-nowrap text-white tabular-nums",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function ScreenshotLightbox({
  screenshots,
  viewing,
  onViewingChange,
}: ScreenshotLightboxProps) {
  const t = useTranslations();

  const switchId = useId();

  const [highlights, setHighlights] = useState(true);

  const index = screenshots.findIndex(({ id }) => id === viewing);
  const screenshot = screenshots[index];

  function step(by: number) {
    const next = screenshots[index + by];

    if (next) {
      onViewingChange(next.id);
    }
  }

  return (
    <Dialog
      open={screenshot !== undefined}
      onOpenChange={(open) => {
        if (!open) {
          onViewingChange(null);
        }
      }}
    >
      {screenshot && (
        <DialogContent
          className="max-h-[96dvh] w-fit max-w-[calc(100%-1rem)] gap-3 p-3 sm:max-w-[calc(100%-2rem)]"
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") {
              step(-1);
            } else if (event.key === "ArrowRight") {
              step(1);
            }
          }}
        >
          <DialogHeader className="flex-row flex-wrap items-center gap-x-4 gap-y-2 pr-8 text-left">
            <div className="flex min-w-0 flex-1 flex-col">
              <DialogTitle className="text-base">
                {t("tools.cafeVisitTracker.import.viewTitle", {
                  number: screenshot.number,
                  count: screenshots.length,
                })}
              </DialogTitle>

              <DialogDescription className="sr-only">
                {t("tools.cafeVisitTracker.import.viewDescription")}
              </DialogDescription>
            </div>

            {screenshot.visitors && (
              <div className="flex items-center gap-2">
                <Switch
                  id={switchId}
                  checked={highlights}
                  onCheckedChange={setHighlights}
                />

                <Label htmlFor={switchId} className="font-normal">
                  {t("tools.cafeVisitTracker.import.highlights")}
                </Label>
              </div>
            )}

            {screenshots.length > 1 && (
              <div className="flex gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-8"
                  disabled={index === 0}
                  aria-label={t("tools.cafeVisitTracker.import.previous")}
                  onClick={() => step(-1)}
                >
                  <ChevronLeftIcon />
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-8"
                  disabled={index === screenshots.length - 1}
                  aria-label={t("tools.cafeVisitTracker.import.next")}
                  onClick={() => step(1)}
                >
                  <ChevronRightIcon />
                </Button>
              </div>
            )}
          </DialogHeader>

          <div className="relative mx-auto w-fit overflow-hidden rounded-md">
            <img
              src={screenshot.url}
              alt={screenshot.name}
              className="block h-auto max-h-[calc(96dvh-5.5rem)] w-auto max-w-full"
            />

            {highlights && screenshot.visitors && (
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  containerType: "inline-size",
                  fontSize: "clamp(9px, 1.15cqw, 18px)",
                }}
              >
                {screenshot.visitors.map((visitor, visitorIndex) => (
                  <VisitorHighlight
                    key={visitorIndex}
                    visitor={visitor}
                    studentId={screenshot.studentIds[visitorIndex] ?? null}
                  />
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}

function VisitorHighlight({ visitor, studentId }: VisitorHighlightProps) {
  const { studentMap } = useStudents();

  const student = studentId ? studentMap[studentId] : null;
  const changed = studentId !== visitor.studentId;
  const color = visitor.uncertain && !changed ? UNCERTAIN_COLOR : VISITOR_COLOR;

  return (
    <div className="absolute" style={place(visitor.region)}>
      <div
        className="absolute inset-0 rounded-[0.3em]"
        style={{
          transform: PORTRAIT_SKEW,
          border: `max(2px, 0.2em) solid ${color}`,
        }}
      />

      <Tag className="top-full left-1/2 mt-[0.5em] -translate-x-1/2">
        {student?.name ?? "?"}
      </Tag>
    </div>
  );
}
