"use client";

import html2canvas from "html2canvas-pro";
import { CheckIcon, ImageIcon, LoaderCircleIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type RefObject, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Acquisitions,
  PullComposition,
} from "@/app/[locale]/recruitment-tracker/_components/session-analytics";
import {
  ChargeGauge,
  Readout,
} from "@/app/[locale]/recruitment-tracker/_components/shared";
import { SparkComparison } from "@/app/[locale]/recruitment-tracker/_components/spark-comparison";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { track } from "@/lib/analytics/posthog.client";
import type {
  RecruitmentStats,
  SparkSystemComparison,
} from "@/lib/recruitment";
import { prepareCdnImagesForScreenshot } from "@/lib/screenshot";

type SparkWithTickets = {
  /** Rebate tickets the session could have used but didn't. */
  unusedTickets: number;
  /** The session's paid pulls with those tickets used. */
  paidPulls: number;
  /** The comparison with those tickets used. */
  comparison: SparkSystemComparison;
};

type SessionSummaryProps = {
  stats: RecruitmentStats | null;
  /** Why the stats could not be worked out, already translated. */
  error?: string;
  /** How the session would have gone in the old spark system. */
  spark?: SparkSystemComparison | null;
  /** The same comparison with every usable rebate ticket used. */
  sparkWithTickets?: SparkWithTickets | null;
  threeStarCount: number;
  /** The session's name, shown above the results in a copied image. */
  name?: string;
};

/** The live results of the session being edited. */
export function SessionSummary({
  stats,
  error,
  spark,
  sparkWithTickets,
  threeStarCount,
  name,
}: SessionSummaryProps) {
  const t = useTranslations();
  const cardRef = useRef<HTMLElement>(null);
  const trimmedName = name?.trim();

  return (
    <aside
      ref={cardRef}
      className="flex flex-col gap-5 rounded-md border bg-background p-4 xl:sticky xl:top-16"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-semibold">{t("tools.recruitment.summary")}</h2>

          {trimmedName && (
            <p
              hidden
              data-screenshot-only
              className="truncate text-sm text-muted-foreground"
            >
              {trimmedName}
            </p>
          )}
        </div>

        {stats && (
          <CopySummaryButton
            cardRef={cardRef}
            pickupCount={stats.pickupCount}
          />
        )}
      </div>

      {stats ? (
        <>
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
            <ChargeGauge
              kind="permanent"
              label={t("tools.recruitment.permanentEndCharge")}
              value={stats.permanentEndCharge}
            />

            <ChargeGauge
              kind="limited"
              label={t("tools.recruitment.limitedEndCharge")}
              value={stats.limitedEndCharge}
            />
          </div>

          <PullComposition stats={stats} />

          <Readout
            className="border-t"
            items={[
              {
                label: t("tools.recruitment.pickupsObtained"),
                value: stats.pickupCount,
              },
              {
                label: t("tools.recruitment.threeStarsObtained"),
                value: threeStarCount,
              },
              {
                label: t("tools.recruitment.pyroxenesSpent"),
                value: stats.pyroxenesSpent.toLocaleString(),
              },
              {
                label: t("tools.recruitment.pyroxenesSaved"),
                value: stats.pyroxenesSaved.toLocaleString(),
              },
              {
                label: t("tools.recruitment.ticketsUsed"),
                value: stats.rebateTicketsUsed,
              },
              {
                label: t("tools.recruitment.ticketsRemaining"),
                value: stats.remainingRebateTickets,
              },
              {
                label: t("tools.recruitment.experiencedThreeStarRate"),
                value: `${stats.experiencedThreeStarRate.toFixed(2)}%`,
              },
              {
                label: t("tools.recruitment.pullsPerThreeStar"),
                value: stats.pullsPerThreeStar?.toFixed(2) ?? "—",
              },
              {
                label: t("tools.recruitment.experiencedPURate"),
                value: `${stats.experiencedPURate.toFixed(2)}%`,
              },
              {
                label: t("tools.recruitment.pullsPerPU"),
                value: stats.pullsPerPU?.toFixed(2) ?? "—",
              },
              {
                label: t("tools.recruitment.softPity"),
                value: `${stats.softPityWins}/${stats.softPityLosses}`,
              },
              {
                label: t("tools.recruitment.hardPity"),
                value: stats.hardPities,
              },
            ]}
          />

          {spark && (
            <SparkComparison
              comparison={spark}
              withTickets={sparkWithTickets}
            />
          )}

          <div className="flex flex-col gap-1">
            <h3 className="text-sm font-semibold">
              {t("tools.recruitment.acquisitions")}
            </h3>

            <Acquisitions stats={stats} />
          </div>
        </>
      ) : error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t("tools.recruitment.summaryPending")}
        </p>
      )}
    </aside>
  );
}

type CopySummaryButtonProps = {
  cardRef: RefObject<HTMLElement | null>;
  pickupCount: number;
};

function CopySummaryButton({ cardRef, pickupCount }: CopySummaryButtonProps) {
  const t = useTranslations();

  const [copying, setCopying] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }

    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [
    copied,
  ]);

  const copy = async () => {
    const card = cardRef.current;

    if (!card || copying) {
      return;
    }

    setCopying(true);

    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "image/png": renderCard(card),
        }),
      ]);
    } catch (err) {
      console.error("Failed to copy the session summary", err);
      toast.error(t("tools.recruitment.copySummaryFailed"));
      return;
    } finally {
      setCopying(false);
    }

    toast.success(t("tools.recruitment.summaryCopied"));
    track("recruitment_summary_copied", {
      pickups_obtained: pickupCount,
    });
    setCopied(true);
  };

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            className="size-7 shrink-0"
            onClick={copy}
            disabled={copying}
            aria-label={t("tools.recruitment.copySummary")}
          >
            {copying ? (
              <LoaderCircleIcon className="animate-spin" />
            ) : copied ? (
              <CheckIcon />
            ) : (
              <ImageIcon />
            )}
          </Button>
        </TooltipTrigger>

        <TooltipContent>{t("tools.recruitment.copySummary")}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

const SCREENSHOT_MARKER = "data-summary-screenshot";

async function renderCard(card: HTMLElement) {
  card.setAttribute(SCREENSHOT_MARKER, "");

  try {
    const canvas = await html2canvas(card, {
      backgroundColor: getComputedStyle(card).backgroundColor,
      scale: Math.max(2, window.devicePixelRatio),
      useCORS: true,
      onclone: (document) => {
        prepareCdnImagesForScreenshot(document);

        const clone = document.querySelector<HTMLElement>(
          `[${SCREENSHOT_MARKER}]`,
        );

        if (!clone) {
          return;
        }

        clone.style.position = "static";

        const style = document.createElement("style");
        style.textContent = `[${SCREENSHOT_MARKER}], [${SCREENSHOT_MARKER}] * { font-variant-numeric: normal !important; }`;
        document.head.append(style);

        for (const button of clone.querySelectorAll("button")) {
          button.remove();
        }

        for (const element of clone.querySelectorAll<HTMLElement>(
          "[data-screenshot-only]",
        )) {
          element.hidden = false;
        }
      },
    });

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) =>
        blob ? resolve(blob) : reject(new Error("Canvas export failed")),
      );
    });
  } finally {
    card.removeAttribute(SCREENSHOT_MARKER);
  }
}
