"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useId, useState } from "react";
import { poolColors } from "@/app/[locale]/recruitment-tracker/_components/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import type { NumericInputValue } from "@/components/ui/numeric-input";
import { Switch } from "@/components/ui/switch";
import { useStudents } from "@/hooks/use-students";
import type { RecruitmentKind } from "@/lib/recruitment";
import {
  CARD_LEAN,
  type Region,
  type ScannedCard,
} from "@/lib/recruitment-scan/types";
import { cn } from "@/lib/utils";

// The cards' outlines, by rarity, as the game colors them
const RARITY_COLORS = [
  "#5b6b85",
  "#e6a800",
  "#e2559f",
];

const MILEAGE_COLOR = "#2f6f9f";

const CARD_SKEW = `skewX(${(-Math.atan(CARD_LEAN) * 180) / Math.PI}deg)`;

export type LightboxScreenshot = {
  id: string;
  number: number;
  url: string;
  name: string;
  cards: ScannedCard[] | null;
  kind: RecruitmentKind | null;
  mileage: NumericInputValue;
  charge: NumericInputValue;
  chargeRegion: Region | null;
  mileageRegion: Region | null;
};

type ScreenshotLightboxProps = {
  screenshots: LightboxScreenshot[];
  viewing: string | null;
  onViewingChange: (id: string | null) => void;
};

function place({ left, top, width, height }: Region) {
  return {
    left: `${left * 100}%`,
    top: `${top * 100}%`,
    width: `${width * 100}%`,
    height: `${height * 100}%`,
  };
}

function Tag({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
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
  const { studentMap } = useStudents();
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
                {t("tools.recruitment.import.viewTitle", {
                  number: screenshot.number,
                  count: screenshots.length,
                })}
              </DialogTitle>

              <DialogDescription className="sr-only">
                {t("tools.recruitment.import.viewDescription")}
              </DialogDescription>
            </div>

            {screenshot.cards && (
              <div className="flex items-center gap-2">
                <Switch
                  id={switchId}
                  checked={highlights}
                  onCheckedChange={setHighlights}
                />

                <Label htmlFor={switchId} className="font-normal">
                  {t("tools.recruitment.import.highlights")}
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
                  aria-label={t("tools.recruitment.import.previous")}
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
                  aria-label={t("tools.recruitment.import.next")}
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

            {highlights && screenshot.cards && (
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  containerType: "inline-size",
                  fontSize: "clamp(9px, 1.15cqw, 18px)",
                }}
              >
                {screenshot.cards.map((card, cardIndex) => {
                  const color = RARITY_COLORS[card.stars - 1];
                  const student = card.studentId
                    ? studentMap[card.studentId]
                    : null;

                  return (
                    <div
                      key={cardIndex}
                      className="absolute"
                      style={place(card.region)}
                    >
                      <div
                        className="absolute inset-0 rounded-[0.3em]"
                        style={{
                          transform: CARD_SKEW,
                          border: `max(2px, 0.2em) solid ${color}`,
                        }}
                      />

                      <Tag className="bottom-full left-[62%] mb-[0.3em] -translate-x-1/2">
                        <span
                          style={{
                            color: card.stars > 1 ? color : undefined,
                          }}
                        >
                          {card.stars}★
                        </span>

                        {card.pickup &&
                          ` ${t("tools.recruitment.import.pickup")}`}

                        {student && ` · ${student.name}`}
                      </Tag>
                    </div>
                  );
                })}

                {(
                  [
                    [
                      screenshot.mileageRegion,
                      MILEAGE_COLOR,
                      t("tools.recruitment.import.mileage"),
                      screenshot.mileage,
                    ],
                    [
                      screenshot.chargeRegion,
                      poolColors(screenshot.kind ?? "permanent").accent,
                      t("tools.recruitment.import.charge"),
                      screenshot.charge,
                    ],
                  ] as const
                ).map(
                  ([region, color, label, value]) =>
                    region && (
                      <div
                        key={label}
                        className="absolute rounded-[0.3em]"
                        style={{
                          ...place(region),
                          outline: `max(2px, 0.2em) solid ${color}`,
                          outlineOffset: "0.2em",
                        }}
                      >
                        <Tag className="top-1/2 right-full mr-[0.7em] -translate-y-1/2">
                          {label} {value === "" ? "?" : value}
                        </Tag>
                      </div>
                    ),
                )}
              </div>
            )}
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
