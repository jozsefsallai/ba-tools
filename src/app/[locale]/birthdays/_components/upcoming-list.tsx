"use client";

import { useLocale, useTranslations } from "next-intl";
import { RelativeDay } from "@/app/[locale]/birthdays/_components/relative-day";
import {
  type BirthdayDate,
  formatMonth,
  formatMonthDay,
  isSoon,
} from "@/app/[locale]/birthdays/_lib/birthday-dates";
import { StudentChip } from "@/components/common/student-chip";
import { cn } from "@/lib/utils";

type UpcomingListProps = {
  dates: BirthdayDate[];
  onSelectDate: (month: number, day: number) => void;
  className?: string;
};

export function UpcomingList({
  dates,
  onSelectDate,
  className,
}: UpcomingListProps) {
  const t = useTranslations();

  const locale = useLocale();

  return (
    <section
      className={cn(
        "flex flex-col gap-2 rounded-xl border bg-card p-4",
        className,
      )}
    >
      <h2 className="font-semibold">{t("tools.birthdays.upcoming.title")}</h2>

      <ol className="flex flex-col divide-y">
        {dates.map((date) => (
          <li key={date.key} className="flex items-center gap-3 py-2.5">
            <button
              type="button"
              onClick={() => onSelectDate(date.month, date.day)}
              aria-label={formatMonthDay(locale, date.month, date.day)}
              className={cn(
                "flex w-12 shrink-0 flex-col items-center rounded-md border bg-muted/40 py-1 transition-colors hover:bg-accent",
                isSoon(date.daysAway) &&
                  "border-pink-300 bg-pink-50 text-pink-700 hover:bg-pink-100 dark:border-pink-800 dark:bg-pink-950/40 dark:text-pink-200 dark:hover:bg-pink-950/70",
              )}
            >
              <span className="text-[10px] font-semibold uppercase opacity-70">
                {formatMonth(locale, date.month, "short")}
              </span>

              <span className="font-nexon-football-gothic text-lg leading-none">
                {date.day}
              </span>
            </button>

            <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
              {date.rows.map((row) => (
                <StudentChip
                  key={row.student.id}
                  studentId={row.student.id}
                  href={`/students/${row.student.id}`}
                  className="text-sm"
                >
                  {row.student.name}
                </StudentChip>
              ))}
            </div>

            <RelativeDay
              daysAway={date.daysAway}
              className={cn(
                "shrink-0 text-xs text-muted-foreground",
                isSoon(date.daysAway) &&
                  "font-semibold text-pink-600 dark:text-pink-300",
              )}
            />
          </li>
        ))}
      </ol>
    </section>
  );
}
