"use client";

import { CalendarIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-mobile";
import { browserTimeZone } from "@/lib/date";

/** Local dates, both included. */
export type DateRange = {
  first: Date;
  last: Date;
};

type DateRangePickerProps = {
  value: DateRange;
  onChange: (range: DateRange) => void;
  min: Date;
  max: Date;
  hint?: string;
  defaultOpen?: boolean;
};

function previousMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() - 1);
}

export function DateRangePicker({
  value,
  onChange,
  min,
  max,
  hint,
  defaultOpen = false,
}: DateRangePickerProps) {
  const t = useTranslations();

  const format = useFormatter();

  const isMobile = useIsMobile();

  const [open, setOpen] = useState(defaultOpen);
  const [picked, setPicked] = useState<Date | null>(null);

  const selected = picked
    ? {
        from: picked,
        to: undefined,
      }
    : {
        from: value.first,
        to: value.last,
      };

  function handleOpenChange(next: boolean) {
    setOpen(next);
    setPicked(null);
  }

  // The first click starts a new range and the second one ends it, in any order
  function handlePick(date: Date) {
    if (!picked) {
      setPicked(date);
      return;
    }

    const [first, last] =
      date < picked
        ? [
            date,
            picked,
          ]
        : [
            picked,
            date,
          ];

    onChange({
      first,
      last,
    });

    handleOpenChange(false);
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="justify-between self-start font-normal"
          title={t("common.dateRangePicker.label")}
        >
          {format.dateTimeRange(value.first, value.last, {
            dateStyle: "medium",
            timeZone: browserTimeZone(),
          })}

          <CalendarIcon className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-auto p-0" align="end">
        <Calendar
          mode="range"
          captionLayout="dropdown"
          numberOfMonths={isMobile ? 1 : 2}
          selected={selected}
          defaultMonth={isMobile ? value.last : previousMonth(value.last)}
          startMonth={min}
          endMonth={max}
          disabled={{
            before: min,
            after: max,
          }}
          onSelect={(_, date) => handlePick(date)}
        />

        <div className="flex flex-col gap-1 border-t p-3 text-xs text-muted-foreground">
          <p>
            {picked
              ? t("common.dateRangePicker.pickLast")
              : t("common.dateRangePicker.pickFirst")}
          </p>

          {hint && <p>{hint}</p>}
        </div>
      </PopoverContent>
    </Popover>
  );
}
