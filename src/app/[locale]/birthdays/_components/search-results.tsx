"use client";

import { useLocale, useTranslations } from "next-intl";
import { formatMonthDay } from "@/app/[locale]/birthdays/_lib/birthday-dates";
import type { BirthdayStudent } from "@/lib/birthdays";
import { buildStudentIconUrl } from "@/lib/url";

type SearchResultsProps = {
  results: BirthdayStudent[];
  onSelectDate: (month: number, day: number) => void;
};

export function SearchResults({ results, onSelectDate }: SearchResultsProps) {
  const t = useTranslations();

  const locale = useLocale();

  if (results.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("tools.birthdays.search.noMatches")}
      </p>
    );
  }

  return (
    <ul
      className="flex flex-wrap gap-2"
      aria-label={t("tools.birthdays.search.title")}
    >
      {results.map((row) => (
        <li key={row.student.id}>
          <button
            type="button"
            onClick={() => onSelectDate(row.month, row.day)}
            className="inline-flex items-center gap-2 rounded-full border bg-background py-1 pr-3 pl-1 text-sm transition-colors hover:bg-accent"
          >
            <img
              src={buildStudentIconUrl(row.student)}
              alt=""
              className="size-7 rounded-full object-cover"
            />

            <span className="font-medium">{row.student.name}</span>

            <span className="text-muted-foreground">
              {formatMonthDay(locale, row.month, row.day)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
