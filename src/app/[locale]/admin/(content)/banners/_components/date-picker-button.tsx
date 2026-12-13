"use client";

import { format } from "date-fns";
import { ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export type DatePickerButtonProps = {
  value: Date;
  onChange: (date: Date) => void;
  disabled?: boolean;
  after?: Date;
  label?: string;
  id?: string;
  className?: string;
};

export function DatePickerButton({
  value,
  onChange,
  disabled,
  after,
  label,
  id,
  className,
}: DatePickerButtonProps) {
  const [open, setOpen] = useState(false);

  const formattedValue = format(value, "MMM d, yyyy");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          type="button"
          id={id}
          aria-label={label && `${label}, ${formattedValue}`}
          disabled={disabled}
          className={className}
        >
          {formattedValue}
          <ChevronDownIcon className="size-4" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-auto overflow-hidden p-0" align="start">
        <Calendar
          mode="single"
          defaultMonth={value}
          selected={value}
          disabled={
            after
              ? {
                  before: after,
                }
              : undefined
          }
          captionLayout="dropdown"
          onSelect={(date) => {
            if (date) {
              onChange(date);
              setOpen(false);
            }
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
