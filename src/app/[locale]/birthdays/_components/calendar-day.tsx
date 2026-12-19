"use client";

import { useTranslations } from "next-intl";
import { RelativeDay } from "@/app/[locale]/birthdays/_components/relative-day";
import type { BirthdayStudent } from "@/lib/birthdays";
import { buildStudentIconUrl } from "@/lib/url";
import { cn } from "@/lib/utils";

const SHOWN_ICONS = 3;

const CELL_CLASS_NAME =
  "flex min-h-14 flex-col gap-1 rounded-md border p-1 sm:min-h-20 sm:p-1.5 xl:min-h-24";

type CalendarDayProps = {
  month: number;
  day: number;
  rows: BirthdayStudent[];
  isToday: boolean;
  isPast: boolean;
  isSoon: boolean;
  daysAway: number;
  isSelected: boolean;
  onSelect: () => void;
};

type DayNumberProps = {
  day: number;
  isToday: boolean;
};

function DayNumber({ day, isToday }: DayNumberProps) {
  return (
    <span
      className={cn(
        "font-nexon-football-gothic flex size-5 items-center justify-center rounded-full text-xs sm:size-6 sm:text-sm",
        isToday && "bg-pink-500 text-white",
      )}
    >
      {day}
    </span>
  );
}

export function CalendarDay({
  month,
  day,
  rows,
  isToday,
  isPast,
  isSoon,
  daysAway,
  isSelected,
  onSelect,
}: CalendarDayProps) {
  const t = useTranslations();

  if (rows.length === 0) {
    return (
      <div
        className={cn(
          CELL_CLASS_NAME,
          "border-transparent bg-muted/30 text-muted-foreground",
          isToday && "border-pink-400 text-foreground",
        )}
      >
        <DayNumber day={day} isToday={isToday} />
      </div>
    );
  }

  const [first] = rows;
  const hiddenCount = rows.length - SHOWN_ICONS;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={isSelected}
      aria-label={t("tools.birthdays.cell.ariaLabel", {
        count: rows.length,
        month,
        day,
      })}
      title={rows.map((row) => row.student.name).join(", ")}
      className={cn(
        CELL_CLASS_NAME,
        "border-pink-200 bg-pink-50 text-left transition-colors hover:border-pink-400 hover:bg-pink-100 dark:border-pink-900/70 dark:bg-pink-950/30 dark:hover:border-pink-700 dark:hover:bg-pink-950/60",
        isToday && "border-pink-400 dark:border-pink-600",
        isSoon &&
          "border-pink-400 bg-pink-100 dark:border-pink-600 dark:bg-pink-900/40",
        isPast && !isSelected && "opacity-55 hover:opacity-100",
        isSelected &&
          "border-sky-500 ring-2 ring-sky-500/40 hover:border-sky-500 dark:border-sky-500 dark:hover:border-sky-500",
      )}
    >
      <DayNumber day={day} isToday={isToday} />

      <span className="relative self-start sm:hidden">
        <img
          src={buildStudentIconUrl(first.student)}
          alt=""
          className="size-7 rounded-full border-2 border-background object-cover"
        />

        {rows.length > 1 && (
          <span className="absolute -right-1.5 -bottom-1 rounded-full border bg-background px-1 text-[9px] font-bold leading-tight">
            +{rows.length - 1}
          </span>
        )}
      </span>

      <span className="hidden flex-wrap items-center gap-y-1 sm:flex">
        {rows.slice(0, SHOWN_ICONS).map((row, index) => (
          <img
            key={row.student.id}
            src={buildStudentIconUrl(row.student)}
            alt=""
            className={cn(
              "size-8 rounded-full border-2 border-background object-cover shadow-sm xl:size-10",
              index > 0 && "-ml-3",
            )}
          />
        ))}

        {hiddenCount > 0 && (
          <span className="ml-1 text-xs font-semibold text-muted-foreground">
            +{hiddenCount}
          </span>
        )}
      </span>

      {isSoon && (
        <RelativeDay
          daysAway={daysAway}
          className="mt-auto hidden truncate text-[11px] font-semibold text-pink-600 lg:block dark:text-pink-300"
        />
      )}
    </button>
  );
}
