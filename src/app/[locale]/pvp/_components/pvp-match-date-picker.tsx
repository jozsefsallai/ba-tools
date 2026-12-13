"use client";

import { ChevronDownIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { usePvpMatchDate } from "@/hooks/use-pvp-match-date";

const DATE_MODE_ITEM_CLASS =
  "rounded-md px-3 text-xs font-semibold hover:text-foreground data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:hover:text-primary-foreground data-[state=on]:shadow-sm";

type PvpMatchDatePickerProps = {
  value: ReturnType<typeof usePvpMatchDate>;
  editing?: boolean;
  disabled?: boolean;
};

export function PvpMatchDatePicker({
  value,
  editing = false,
  disabled = false,
}: PvpMatchDatePickerProps) {
  const t = useTranslations();

  const id = useId();

  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{t("tools.pvp.match.date")}</Label>

      <div className="flex items-center gap-2 max-md:flex-col max-md:items-stretch">
        <Popover open={open && !disabled} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              id={id}
              variant="outline"
              disabled={disabled}
              className="min-w-0 flex-1 justify-between"
            >
              {value.date.toLocaleDateString()} <ChevronDownIcon />
            </Button>
          </PopoverTrigger>

          <PopoverContent className="w-auto overflow-hidden p-0" align="start">
            <Calendar
              mode="single"
              selected={value.date}
              defaultMonth={value.date}
              captionLayout="dropdown"
              disabled={disabled}
              onSelect={(date) => {
                value.handleDateSelection(date);
                setOpen(false);
              }}
            />
          </PopoverContent>
        </Popover>

        {!editing && (
          <ToggleGroup
            type="single"
            value={value.dateMode}
            disabled={disabled}
            size="sm"
            variant="default"
            className="gap-1 rounded-lg border bg-muted/40 p-1 shadow-sm"
            aria-label={t("tools.pvp.match.date")}
            onValueChange={(mode) => {
              if (mode === "today" || mode === "last") {
                value.setDateModeAndDefault(mode);
              }
            }}
          >
            <ToggleGroupItem
              value="last"
              disabled={disabled || !value.lastDate}
              className={DATE_MODE_ITEM_CLASS}
            >
              {t("tools.pvp.match.last")}
            </ToggleGroupItem>

            <ToggleGroupItem value="today" className={DATE_MODE_ITEM_CLASS}>
              {t("tools.pvp.match.today")}
            </ToggleGroupItem>
          </ToggleGroup>
        )}
      </div>
    </div>
  );
}
