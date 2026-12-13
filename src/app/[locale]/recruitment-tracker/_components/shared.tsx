"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { Translate } from "@/i18n/types";
import {
  HARD_PITY,
  RECRUITMENT_COLORS,
  type RecruitmentKind,
  type RecruitmentSessionKind,
  SOFT_PITY,
} from "@/lib/recruitment";
import { cn } from "@/lib/utils";

type PoolMarkProps = {
  kind: RecruitmentKind;
  className?: string;
};

type ChargeGaugeProps = {
  kind: RecruitmentKind;
  value: number;
  label?: ReactNode;
  compact?: boolean;
  className?: string;
};

type MilestoneProps = {
  kind: RecruitmentKind;
  charge: number;
  reached: boolean;
  className: string;
};

type SessionKindLabelProps = {
  kind: RecruitmentSessionKind;
  isFestBanner?: boolean;
  className?: string;
};

export function poolColors(kind: RecruitmentKind) {
  return kind === "limited"
    ? RECRUITMENT_COLORS.limited
    : RECRUITMENT_COLORS.base;
}

export function formatRate(numerator: number, denominator: number) {
  return denominator === 0
    ? "—"
    : `${((numerator / denominator) * 100).toFixed(2)}%`;
}

function chargeHint(value: number, t: Translate) {
  if (value >= HARD_PITY) {
    return t("tools.recruitment.atHardPity");
  }

  if (value < SOFT_PITY) {
    return t("tools.recruitment.toSoftPity", {
      count: SOFT_PITY - value,
    });
  }

  return t("tools.recruitment.toHardPity", {
    count: HARD_PITY - value,
  });
}

function sessionKindName(
  kind: RecruitmentSessionKind,
  isFestBanner: boolean | undefined,
  t: Translate,
) {
  if (kind === "mixed") {
    return t("tools.recruitment.mixed");
  }

  if (isFestBanner) {
    return t("tools.recruitment.festLimited");
  }

  return t(`tools.recruitment.${kind}`);
}

/** The colour dot that stands for a banner type. */
export function PoolMark({ kind, className }: PoolMarkProps) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-2 shrink-0 rounded-full", className)}
      style={{
        backgroundColor: poolColors(kind).accent,
      }}
    />
  );
}

export function ChargeGauge({
  kind,
  value,
  label,
  compact = false,
  className,
}: ChargeGaugeProps) {
  const t = useTranslations();

  const hint = chargeHint(value, t);

  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-medium">
            <PoolMark kind={kind} />

            <span className="truncate">
              {label ?? t(`tools.recruitment.${kind}`)}
            </span>
          </div>

          {!compact && (
            <div className="text-xs text-muted-foreground">{hint}</div>
          )}
        </div>

        <div className="shrink-0 font-nexon-football-gothic leading-none">
          <span className={compact ? "text-xl" : "text-3xl"}>{value}</span>
          <span className="text-sm text-muted-foreground">/{HARD_PITY}</span>
        </div>
      </div>

      <div
        className="relative my-1.5 h-2.5 rounded-full bg-[#d4d4d4]/45 dark:bg-[#d4d4d4]/20"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={HARD_PITY}
        aria-valuenow={value}
      >
        <div
          className="h-full rounded-full transition-all"
          style={{
            width: `${Math.min(100, (value / HARD_PITY) * 100)}%`,
            backgroundColor: poolColors(kind).trackAccent,
          }}
        />

        <Milestone
          className="left-1/2 -translate-x-1/2"
          kind={kind}
          charge={SOFT_PITY}
          reached={value >= SOFT_PITY}
        />

        <Milestone
          className="right-0"
          kind={kind}
          charge={HARD_PITY}
          reached={value >= HARD_PITY}
        />
      </div>
    </div>
  );
}

function Milestone({ kind, charge, reached, className }: MilestoneProps) {
  const colors = poolColors(kind);

  return (
    <span
      className={cn(
        "absolute top-1/2 -translate-y-1/2 rounded-full border-2 bg-background px-2 text-[11px] leading-4 font-medium tabular-nums",
        className,
      )}
      style={{
        borderColor: reached
          ? colors.labelBorderActive
          : RECRUITMENT_COLORS.labelBorder,
        color: reached ? colors.labelTextActive : RECRUITMENT_COLORS.labelText,
      }}
    >
      {charge}
    </span>
  );
}

export function SessionKindLabel({
  kind,
  isFestBanner,
  className,
}: SessionKindLabelProps) {
  const t = useTranslations();

  return (
    <span
      className={cn("inline-flex items-center gap-1.5", className)}
      style={{
        color: kind === "mixed" ? undefined : poolColors(kind).labelTextActive,
      }}
    >
      <span className="inline-flex gap-0.5">
        {kind !== "limited" && <PoolMark kind="permanent" />}
        {kind !== "permanent" && <PoolMark kind="limited" />}
      </span>

      {sessionKindName(kind, isFestBanner, t)}
    </span>
  );
}
