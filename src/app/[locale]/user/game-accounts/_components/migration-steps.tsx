"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const STEPS = [
  "accounts",
  "connect",
] as const;

export type MigrationStep = (typeof STEPS)[number];

type MigrationStepsProps = {
  current: MigrationStep;
  canConnect: boolean;
  disabled: boolean;
  onChange: (step: MigrationStep) => void;
};

type StepHeadingProps = {
  title: string;
  description: string;
  note?: string;
  focusOnMount: boolean;
};

export function MigrationSteps({
  current,
  canConnect,
  disabled,
  onChange,
}: MigrationStepsProps) {
  const t = useTranslations();

  return (
    <nav aria-label={t("common.gameAccounts.migrate.steps.label")}>
      <ol className="flex gap-x-6 border-b max-sm:gap-x-4">
        {STEPS.map((step, index) => (
          <li key={step} className="min-w-0">
            <button
              type="button"
              disabled={disabled || (step === "connect" && !canConnect)}
              aria-current={step === current ? "step" : undefined}
              className={cn(
                "-mb-px flex h-full items-center gap-2 border-b-2 border-transparent pt-1 pb-2.5 text-left text-sm font-medium text-muted-foreground outline-none enabled:cursor-pointer enabled:hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                step === current && "border-primary text-foreground",
              )}
              onClick={() => onChange(step)}
            >
              <span
                className={cn(
                  "flex size-5.5 shrink-0 skew-x-[-11deg] items-center justify-center rounded-sm bg-muted font-nexon-football-gothic text-xs",
                  step === current && "bg-primary text-primary-foreground",
                )}
              >
                <span className="skew-x-[11deg]">{index + 1}</span>
              </span>

              {t(`common.gameAccounts.migrate.steps.${step}`)}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/**
 * The heading repeats the step's name above, so it's only for screen readers.
 * It takes the focus when the step was changed, since the button for it is gone.
 */
export function StepHeading({
  title,
  description,
  note,
  focusOnMount,
}: StepHeadingProps) {
  const ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focusOnMount) {
      ref.current?.focus();
    }
  }, [
    focusOnMount,
  ]);

  return (
    <div className="relative max-w-[75ch]">
      <h2 ref={ref} tabIndex={-1} className="sr-only scroll-mt-40">
        {title}
      </h2>

      <p>{description}</p>
      {note && <p className="mt-1 text-sm text-muted-foreground">{note}</p>}
    </div>
  );
}
