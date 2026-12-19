import type { BirthdayStudent } from "@/lib/birthdays";
import { daysUntilNextBirthday } from "@/lib/birthdays";

// A leap year, so February 29 formats too.
const FORMAT_YEAR = 2000;

// January 2, 2000 was a Sunday.
const FIRST_SUNDAY = 2;

// Birthdays this close get highlighted.
const SOON_DAYS = 7;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type BirthdayDate = {
  key: string;
  month: number;
  day: number;
  daysAway: number;
  rows: BirthdayStudent[];
};

/** The dates with birthdays, soonest first. */
export function groupByUpcomingDate(rows: BirthdayStudent[], today: Date) {
  const byKey = new Map<string, BirthdayDate>();

  for (const row of rows) {
    const existing = byKey.get(row.key);

    if (existing) {
      existing.rows.push(row);
      continue;
    }

    byKey.set(row.key, {
      key: row.key,
      month: row.month,
      day: row.day,
      daysAway: daysUntilNextBirthday(row.month, row.day, today),
      rows: [
        row,
      ],
    });
  }

  return [
    ...byKey.values(),
  ].sort((a, b) => a.daysAway - b.daysAway);
}

/** The year a month's next birthdays fall in, counting from today. */
export function calendarYear(month: number, today: Date) {
  if (month < today.getMonth() + 1) {
    return today.getFullYear() + 1;
  }

  return today.getFullYear();
}

export function formatMonthDay(locale: string, month: number, day: number) {
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    day: "numeric",
  }).format(new Date(FORMAT_YEAR, month - 1, day));
}

export function formatShortMonthDay(
  locale: string,
  month: number,
  day: number,
) {
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
  }).format(new Date(FORMAT_YEAR, month - 1, day));
}

/**
 * Days from today to a date on the calendar, negative when it has passed. A
 * leap day shown in a common year counts as March 1, when it's celebrated.
 */
export function daysFromToday(
  year: number,
  month: number,
  day: number,
  today: Date,
) {
  const target = Date.UTC(year, month - 1, day);
  const start = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  return Math.round((target - start) / MS_PER_DAY);
}

export function formatMonth(
  locale: string,
  month: number,
  width: "long" | "short",
) {
  return new Intl.DateTimeFormat(locale, {
    month: width,
  }).format(new Date(FORMAT_YEAR, month - 1, 1));
}

export function formatMonthYear(locale: string, month: number, year: number) {
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, 1));
}

/** Short weekday names, Sunday first. */
export function weekdayNames(locale: string) {
  const format = new Intl.DateTimeFormat(locale, {
    weekday: "short",
  });

  return Array.from(
    {
      length: 7,
    },
    (_, index) => format.format(new Date(FORMAT_YEAR, 0, FIRST_SUNDAY + index)),
  );
}

/** Coming up within the next week, today not included. */
export function isSoon(daysAway: number) {
  return daysAway > 0 && daysAway <= SOON_DAYS;
}
