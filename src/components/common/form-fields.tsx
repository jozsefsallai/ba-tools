"use client";

import { CalendarIcon } from "lucide-react";
import { useFormatter } from "next-intl";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { browserTimeZone } from "@/lib/date";
import { cn } from "@/lib/utils";

type FieldProps = {
  label: string;
  htmlFor?: string;
  hint?: string;
  className?: string;
  children: ReactNode;
};

type DatePickerProps = {
  value: Date;
  onChange: (date: Date) => void;
};

export function Field({
  label,
  htmlFor,
  hint,
  className,
  children,
}: FieldProps) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>

      {children}

      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function DatePicker({ value, onChange }: DatePickerProps) {
  const format = useFormatter();

  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="justify-between font-normal"
        >
          {format.dateTime(value, {
            dateStyle: "medium",
            timeZone: browserTimeZone(),
          })}

          <CalendarIcon className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-auto overflow-hidden p-0" align="start">
        <Calendar
          mode="single"
          selected={value}
          captionLayout="dropdown"
          onSelect={(date) => {
            if (date) {
              // The calendar gives midnight. Use the current time of day, so
              // sessions logged on the same day keep the order they were added in.
              const now = new Date();

              date.setHours(
                now.getHours(),
                now.getMinutes(),
                now.getSeconds(),
                now.getMilliseconds(),
              );

              onChange(date);
            }

            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
