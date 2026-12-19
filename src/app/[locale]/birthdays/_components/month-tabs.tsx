"use client";

import { CakeIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { formatMonth } from "@/app/[locale]/birthdays/_lib/birthday-dates";
import { cn } from "@/lib/utils";

const MONTH_NUMBERS = Array.from(
  {
    length: 12,
  },
  (_, index) => index + 1,
);

type MonthTabsProps = {
  selectedMonth: number;
  currentMonth: number;
  countByMonth: number[];
  onSelectMonth: (month: number) => void;
};

export function MonthTabs({
  selectedMonth,
  currentMonth,
  countByMonth,
  onSelectMonth,
}: MonthTabsProps) {
  const t = useTranslations();

  const locale = useLocale();

  return (
    <div className="grid grid-cols-6 gap-1.5 lg:grid-cols-12">
      {MONTH_NUMBERS.map((month) => {
        const count = countByMonth[month - 1];
        const isSelected = month === selectedMonth;

        return (
          <button
            key={month}
            type="button"
            onClick={() => onSelectMonth(month)}
            aria-pressed={isSelected}
            title={t("tools.birthdays.calendar.count", {
              count,
            })}
            className={cn(
              "relative flex flex-col items-center rounded-md border px-1 py-1.5 transition-colors hover:bg-accent",
              isSelected &&
                "border-sky-600 bg-sky-600 text-white hover:bg-sky-600",
              !isSelected && count === 0 && "text-muted-foreground",
            )}
          >
            <span className="text-sm font-semibold">
              {formatMonth(locale, month, "short")}
            </span>

            <span
              className={cn(
                "flex items-center gap-1 text-xs",
                !isSelected && "text-muted-foreground",
              )}
            >
              <CakeIcon className="size-3" aria-hidden />

              <span className="font-nexon-football-gothic tabular-nums">
                {count}
              </span>
            </span>

            {month === currentMonth && (
              <span className="absolute top-1 right-1 size-1.5 rounded-full bg-pink-500" />
            )}
          </button>
        );
      })}
    </div>
  );
}
