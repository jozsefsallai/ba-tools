"use client";

import { type ChangeEvent, type ComponentProps, useState } from "react";
import { Input } from "@/components/ui/input";
import { clamp } from "@/lib/math";

type ClampedNumberInputProps = Omit<
  ComponentProps<typeof Input>,
  "type" | "value" | "defaultValue" | "min" | "max" | "onChange"
> & {
  value: number | undefined;
  min?: number;
  max?: number;
  allowDecimals?: boolean;
  // What an emptied field counts as. Without it, the last value comes back.
  emptyValue?: number;
  onValueChange: (value: number) => void;
};

export function ClampedNumberInput({
  value,
  min = Number.NEGATIVE_INFINITY,
  max = Number.POSITIVE_INFINITY,
  allowDecimals = false,
  emptyValue,
  onValueChange,
  onFocus,
  onBlur,
  ...props
}: ClampedNumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null);

  function parse(text: string) {
    if (text === "") {
      return emptyValue;
    }

    const parsed = Number(text);

    if (Number.isNaN(parsed)) {
      return undefined;
    }

    return allowDecimals ? parsed : Math.round(parsed);
  }

  function report(next: number) {
    if (next !== value) {
      onValueChange(next);
    }
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const text = event.target.value;
    const next = parse(text);

    if (next !== undefined && next > max) {
      setDraft(max.toString());
      report(max);

      return;
    }

    setDraft(text);

    if (next !== undefined && next >= min) {
      report(next);
    }
  }

  function settle() {
    const next = draft === null ? undefined : parse(draft);

    if (next !== undefined) {
      report(clamp(next, min, max));
    }

    setDraft(null);
  }

  return (
    <Input
      inputMode={min >= 0 && !allowDecimals ? "numeric" : undefined}
      {...props}
      type="number"
      min={Number.isFinite(min) ? min : undefined}
      max={Number.isFinite(max) ? max : undefined}
      value={draft ?? value?.toString() ?? ""}
      onChange={handleChange}
      onFocus={(event) => {
        event.currentTarget.select();
        onFocus?.(event);
      }}
      onBlur={(event) => {
        settle();
        onBlur?.(event);
      }}
    />
  );
}
