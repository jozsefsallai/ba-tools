"use client";

import { CalendarIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useCycleFormatter } from "@/app/[locale]/cafe-visit-tracker/_components/shared";
import { DatePicker } from "@/components/common/form-fields";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CAFE_CYCLE_MS,
  cafeCycleStart,
  currentCafeCycleStart,
  FIRST_CAFE_CYCLE,
} from "@/lib/cafe-visits/cycles";
import { browserTimeZone } from "@/lib/date";

type CycleJumpProps = {
  value: number;
  current: number;
  onChange: (cycleStart: number) => void;
};

type CyclePickerProps = {
  value: number;
  timeLabel: string;
  onChange: (cycleStart: number) => void;
};

function cyclesOfDate(date: Date) {
  const midnight = new Date(date);

  midnight.setHours(0, 0, 0, 0);

  const nextMidnight = new Date(midnight);

  nextMidnight.setDate(nextMidnight.getDate() + 1);

  const cycles: number[] = [];

  // Usually two, but one or three on a day the clocks change
  for (
    let cycle = cafeCycleStart(midnight.getTime() + CAFE_CYCLE_MS - 1);
    cycle < nextMidnight.getTime();
    cycle += CAFE_CYCLE_MS
  ) {
    cycles.push(cycle);
  }

  return cycles;
}

function cycleOnDate(date: Date, cycleStart: number, current: number) {
  const index = cyclesOfDate(new Date(cycleStart)).indexOf(cycleStart);

  const cycles = cyclesOfDate(date);

  return Math.max(
    FIRST_CAFE_CYCLE,
    Math.min(cycles[index] ?? cycles[cycles.length - 1], current),
  );
}

function useCycleTimesFormatter() {
  const format = useFormatter();

  return function formatCycleTimes(cycleStart: number) {
    return [
      cycleStart,
      cycleStart + CAFE_CYCLE_MS,
    ]
      .map((time) =>
        format.dateTime(time, {
          timeStyle: "short",
          timeZone: browserTimeZone(),
        }),
      )
      .join(" – ");
  };
}

export function CycleJump({ value, current, onChange }: CycleJumpProps) {
  const t = useTranslations();

  const formatCycle = useCycleFormatter();
  const formatCycleTimes = useCycleTimesFormatter();

  const selected = new Date(value);
  const firstDate = new Date(FIRST_CAFE_CYCLE);
  const lastDate = new Date(current);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          className="h-auto min-w-56 flex-col gap-0 py-1"
          title={t("tools.cafeVisitTracker.jumpToCycle")}
        >
          <span className="text-xs font-normal text-muted-foreground">
            {value === current
              ? t("tools.cafeVisitTracker.currentCycle")
              : t("tools.cafeVisitTracker.pastCycle")}
          </span>

          <span className="flex items-center gap-2">
            {formatCycle(value)}
            <CalendarIcon className="text-muted-foreground" />
          </span>
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-auto p-0">
        <Calendar
          mode="single"
          required
          captionLayout="dropdown"
          selected={selected}
          defaultMonth={selected}
          startMonth={firstDate}
          endMonth={lastDate}
          disabled={{
            before: firstDate,
            after: lastDate,
          }}
          onSelect={(date) => onChange(cycleOnDate(date, value, current))}
        />

        <div className="flex flex-col gap-1 border-t p-3">
          {cyclesOfDate(selected).map((cycle) => (
            <Button
              key={cycle}
              variant={cycle === value ? "secondary" : "ghost"}
              size="sm"
              aria-pressed={cycle === value}
              disabled={cycle < FIRST_CAFE_CYCLE || cycle > current}
              onClick={() => onChange(cycle)}
            >
              {formatCycleTimes(cycle)}
            </Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function CyclePicker({ value, timeLabel, onChange }: CyclePickerProps) {
  const formatCycleTimes = useCycleTimesFormatter();

  const current = currentCafeCycleStart();
  const cycles = cyclesOfDate(new Date(value));

  return (
    <div className="flex flex-col gap-2">
      <DatePicker
        value={new Date(value)}
        onChange={(date) => onChange(cycleOnDate(date, value, current))}
      />

      <Select
        value={String(value)}
        onValueChange={(next) => {
          if (next) {
            onChange(Number(next));
          }
        }}
      >
        <SelectTrigger className="w-full" aria-label={timeLabel}>
          <SelectValue />
        </SelectTrigger>

        <SelectContent>
          {cycles.map((cycle) => (
            <SelectItem
              key={cycle}
              value={String(cycle)}
              disabled={cycle < FIRST_CAFE_CYCLE || cycle > current}
            >
              {formatCycleTimes(cycle)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
