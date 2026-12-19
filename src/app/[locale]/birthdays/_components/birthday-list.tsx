"use client";

import { ArrowLeftIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { BirthdayGiftPreference } from "@/app/[locale]/birthdays/_components/birthdays-view";
import { FavoriteGifts } from "@/app/[locale]/birthdays/_components/favorite-gifts";
import { RelativeDay } from "@/app/[locale]/birthdays/_components/relative-day";
import {
  type BirthdayDate,
  daysFromToday,
  formatMonth,
  formatMonthDay,
  formatShortMonthDay,
  isSoon,
} from "@/app/[locale]/birthdays/_lib/birthday-dates";
import { EmptyNotice } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { BirthdayStudent } from "@/lib/birthdays";
import { buildStudentIconUrl } from "@/lib/url";
import { cn } from "@/lib/utils";

type BirthdayListProps = {
  month: number;
  year: number;
  day: number | null;
  today: Date;
  dates: BirthdayDate[];
  favoriteGiftsByStudentId: Record<string, BirthdayGiftPreference[]>;
  onShowMonth: () => void;
  className?: string;
};

type StudentRowProps = {
  row: BirthdayStudent;
  daysAway: number;
  gifts: BirthdayGiftPreference[];
  showDate: boolean;
};

function StudentRow({ row, daysAway, gifts, showDate }: StudentRowProps) {
  const t = useTranslations();

  const locale = useLocale();

  const href = `/students/${row.student.id}`;
  const isToday = daysAway === 0;
  const isPast = daysAway < 0;

  return (
    <li
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-background p-2.5",
        isPast && "opacity-60",
        isToday &&
          "border-pink-400 bg-pink-50 dark:border-pink-700 dark:bg-pink-950/30",
      )}
    >
      <div className="flex min-w-44 flex-1 items-center gap-3">
        <Link href={href} aria-hidden tabIndex={-1} className="shrink-0">
          <img
            src={buildStudentIconUrl(row.student)}
            alt=""
            className="size-11 rounded-full border object-cover"
          />
        </Link>

        <div className="flex min-w-0 flex-col">
          <Link href={href} className="truncate font-semibold hover:underline">
            {row.student.name}
          </Link>

          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            {showDate && (
              <>
                <span className="shrink-0 font-medium text-foreground">
                  {formatShortMonthDay(locale, row.month, row.day)}
                </span>
                ·
              </>
            )}

            {isPast ? (
              <span className="truncate">
                {t("tools.birthdays.calendar.passed")}
              </span>
            ) : (
              <RelativeDay
                daysAway={daysAway}
                className={cn(
                  "truncate",
                  (isToday || isSoon(daysAway)) &&
                    "font-semibold text-pink-600 dark:text-pink-300",
                )}
              />
            )}
          </span>
        </div>
      </div>

      <FavoriteGifts gifts={gifts} limit={3} size="sm" className="ml-auto" />
    </li>
  );
}

export function BirthdayList({
  month,
  year,
  day,
  today,
  dates,
  favoriteGiftsByStudentId,
  onShowMonth,
  className,
}: BirthdayListProps) {
  const t = useTranslations();

  const locale = useLocale();

  const shownDates = dates
    .filter(
      (date) => date.month === month && (day === null || date.day === day),
    )
    .sort((a, b) => a.day - b.day);

  const studentCount = shownDates.reduce(
    (sum, date) => sum + date.rows.length,
    0,
  );

  return (
    <section
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-card p-4",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-col">
          <h3 className="text-lg font-bold">
            {day === null
              ? formatMonth(locale, month, "long")
              : formatMonthDay(locale, month, day)}
          </h3>

          <span className="text-sm text-muted-foreground">
            {t("tools.birthdays.calendar.count", {
              count: studentCount,
            })}
          </span>
        </div>

        {day !== null && (
          <Button variant="ghost" size="sm" onClick={onShowMonth}>
            <ArrowLeftIcon />
            {t("tools.birthdays.calendar.showMonth", {
              month: formatMonth(locale, month, "long"),
            })}
          </Button>
        )}
      </div>

      {studentCount === 0 ? (
        <EmptyNotice className="p-6 text-sm">
          {t("tools.birthdays.calendar.empty")}
        </EmptyNotice>
      ) : (
        <ul className="flex flex-col gap-2 overflow-y-auto xl:max-h-[42rem]">
          {shownDates.flatMap((date) =>
            date.rows.map((row) => (
              <StudentRow
                key={row.student.id}
                row={row}
                daysAway={daysFromToday(year, date.month, date.day, today)}
                gifts={favoriteGiftsByStudentId[row.student.id] ?? []}
                showDate={day === null}
              />
            )),
          )}
        </ul>
      )}
    </section>
  );
}
