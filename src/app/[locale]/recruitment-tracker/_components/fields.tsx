"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { PoolMark } from "@/app/[locale]/recruitment-tracker/_components/shared";
import { Field } from "@/components/common/form-fields";
import {
  NumericInput,
  type NumericInputValue,
} from "@/components/ui/numeric-input";
import { HARD_PITY, type RecruitmentKind } from "@/lib/recruitment";

type FormSectionProps = {
  title: string;
  action?: ReactNode;
  children: ReactNode;
};

type PoolFieldsProps = {
  kind: RecruitmentKind;
  startCharge: NumericInputValue;
  onStartChargeChange: (value: NumericInputValue) => void;
  pulls: NumericInputValue;
  onPullsChange: (value: NumericInputValue) => void;
};

export function FormSection({ title, action, children }: FormSectionProps) {
  return (
    <section className="flex flex-col gap-4 border-t pt-4">
      <div className="flex min-h-8 items-center justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        {action}
      </div>

      {children}
    </section>
  );
}

/** The starting charge and pull count of one banner type. */
export function PoolFields({
  kind,
  startCharge,
  onStartChargeChange,
  pulls,
  onPullsChange,
}: PoolFieldsProps) {
  const t = useTranslations();

  return (
    <div className="flex flex-col gap-3 rounded-md border p-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        <PoolMark kind={kind} />
        {t(`tools.recruitment.${kind}`)}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field
          label={t("tools.recruitment.startCharge")}
          htmlFor={`session-${kind}-start`}
        >
          <NumericInput
            id={`session-${kind}-start`}
            min={0}
            max={HARD_PITY}
            value={startCharge}
            onValueChange={onStartChargeChange}
          />
        </Field>

        <Field
          label={t("tools.recruitment.pulls")}
          htmlFor={`session-${kind}-pulls`}
        >
          <NumericInput
            id={`session-${kind}-pulls`}
            min={0}
            value={pulls}
            onValueChange={onPullsChange}
          />
        </Field>
      </div>
    </div>
  );
}
