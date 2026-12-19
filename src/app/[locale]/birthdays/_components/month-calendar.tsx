"use client";

import { getDay, getDaysInMonth } from "date-fns";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDay } from "@/app/[locale]/birthdays/_components/calendar-day";
import {
  daysFromToday,
  formatMonthYear,
  isSoon,
  weekdayNames,
} from "@/app/[locale]/birthdays/_lib/birthday-dates";
import { Button } from "@/components/ui/button";
import type { BirthdayStudent } from "@/lib/birthdays";
import { birthdayKey } from "@/lib/birthdays";

type MonthCalendarProps = {
  month: number;
  year: number;
  birthdaysByDate: Map<string, BirthdayStudent[]>;
  today: Date;
  selectedDay: number | null;
  onSelectDay: (day: number) => void;
  onChangeMonth: (offset: number) => void;
};

/**
 * The days of the month. February always gets a 29th when someone's birthday
 * is on it, so leap day birthdays don't vanish in other years.
 */
function monthDayCount(
  month: number,
  year: number,
  birthdaysByDate: Map<string, BirthdayStudent[]>,
) {
  const dayCount = getDaysInMonth(new Date(year, month - 1, 1));

  if (
    month === 2 &&
    dayCount === 28 &&
    birthdaysByDate.has(birthdayKey(2, 29))
  ) {
    return 29;
  }

  return dayCount;
}

export function MonthCalendar({
  month,
  year,
  birthdaysByDate,
  today,
  selectedDay,
  onSelectDay,
  onChangeMonth,
}: MonthCalendarProps) {
  const t = useTranslations();

  const locale = useLocale();

  const firstDayOffset = getDay(new Date(year, month - 1, 1));
  const dayCount = monthDayCount(month, year, birthdaysByDate);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="outline"
          size="icon"
          className="size-8"
          onClick={() => onChangeMonth(-1)}
          aria-label={t("tools.birthdays.calendar.previousMonth")}
        >
          <ChevronLeftIcon />
        </Button>

        <h3 className="text-lg font-bold">
          {formatMonthYear(locale, month, year)}
        </h3>

        <Button
          variant="outline"
          size="icon"
          className="size-8"
          onClick={() => onChangeMonth(1)}
          aria-label={t("tools.birthdays.calendar.nextMonth")}
        >
          <ChevronRightIcon />
        </Button>
      </div>

      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {weekdayNames(locale).map((name) => (
          <div
            key={name}
            className="pb-1 text-center text-xs font-medium text-muted-foreground"
          >
            {name}
          </div>
        ))}

        {Array.from(
          {
            length: firstDayOffset,
          },
          (_, index) => (
            <div key={`empty-${index}`} />
          ),
        )}

        {Array.from(
          {
            length: dayCount,
          },
          (_, index) => {
            const day = index + 1;
            const key = birthdayKey(month, day);
            const daysAway = daysFromToday(year, month, day, today);

            return (
              <CalendarDay
                key={key}
                month={month}
                day={day}
                rows={birthdaysByDate.get(key) ?? []}
                isToday={daysAway === 0}
                isPast={daysAway < 0}
                isSoon={isSoon(daysAway)}
                daysAway={daysAway}
                isSelected={day === selectedDay}
                onSelect={() => onSelectDay(day)}
              />
            );
          },
        )}
      </div>
    </div>
  );
}
