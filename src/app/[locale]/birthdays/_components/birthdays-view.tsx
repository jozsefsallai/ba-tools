"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { BirthdayHero } from "@/app/[locale]/birthdays/_components/birthday-hero";
import { BirthdayList } from "@/app/[locale]/birthdays/_components/birthday-list";
import { FilterBar } from "@/app/[locale]/birthdays/_components/filter-bar";
import { MonthCalendar } from "@/app/[locale]/birthdays/_components/month-calendar";
import { MonthTabs } from "@/app/[locale]/birthdays/_components/month-tabs";
import { SearchResults } from "@/app/[locale]/birthdays/_components/search-results";
import { UpcomingList } from "@/app/[locale]/birthdays/_components/upcoming-list";
import {
  calendarYear,
  groupByUpcomingDate,
} from "@/app/[locale]/birthdays/_lib/birthday-dates";
import { Skeleton } from "@/components/ui/skeleton";
import { useStudents } from "@/hooks/use-students";
import {
  type BirthdayStudent,
  extractBirthdayStudents,
  groupStudentsByDate,
} from "@/lib/birthdays";
import { orderStudentsByFuzzyNameQuery } from "@/lib/student-search-query";
import type { Gift } from "~prisma";

const UPCOMING_DATE_COUNT = 6;
const SEARCH_RESULT_LIMIT = 24;

export type BirthdayGiftPreference = Pick<
  Gift,
  "id" | "iconName" | "name" | "nameJP" | "rarity"
> & {
  preference: "adored" | "loved" | "liked";
};

type BirthdaysViewProps = {
  favoriteGiftsByStudentId: Record<string, BirthdayGiftPreference[]>;
};

type Selection = {
  month: number;
  year: number;
  day: number | null;
};

function filterBirthdayStudents(rows: BirthdayStudent[], search: string) {
  if (!search) {
    return rows;
  }

  const rowsByStudentId = new Map(
    rows.map((row) => [
      row.student.id,
      row,
    ]),
  );

  return orderStudentsByFuzzyNameQuery(
    rows.map((row) => row.student),
    search,
  ).ordered.flatMap((student) => rowsByStudentId.get(student.id) ?? []);
}

function countByMonth(rows: BirthdayStudent[]) {
  const counts = Array.from(
    {
      length: 12,
    },
    () => 0,
  );

  for (const row of rows) {
    counts[row.month - 1] += 1;
  }

  return counts;
}

function BirthdaysSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>

      <Skeleton className="h-[36rem] rounded-xl" />
    </div>
  );
}

export function BirthdaysView({
  favoriteGiftsByStudentId,
}: BirthdaysViewProps) {
  const t = useTranslations();

  const { students } = useStudents();

  const [search, setSearch] = useState("");
  const [selection, setSelection] = useState<Selection | null>(null);

  // Only known on the client, so the server render doesn't pick a different day.
  const [today, setToday] = useState<Date | null>(null);

  const calendarRef = useRef<HTMLElement>(null);

  const birthdayStudents = useMemo(
    () =>
      extractBirthdayStudents(
        students.filter((student) => student.baseVariantId === null),
      ),
    [
      students,
    ],
  );

  const trimmedSearch = search.trim();

  const filteredStudents = useMemo(
    () => filterBirthdayStudents(birthdayStudents, trimmedSearch),
    [
      birthdayStudents,
      trimmedSearch,
    ],
  );

  const allDates = useMemo(
    () => (today ? groupByUpcomingDate(birthdayStudents, today) : []),
    [
      birthdayStudents,
      today,
    ],
  );

  const filteredDates = useMemo(
    () => (today ? groupByUpcomingDate(filteredStudents, today) : []),
    [
      filteredStudents,
      today,
    ],
  );

  const filteredByDate = useMemo(
    () => groupStudentsByDate(filteredStudents),
    [
      filteredStudents,
    ],
  );

  useEffect(() => {
    setToday(new Date());
  }, []);

  if (!today || allDates.length === 0) {
    return <BirthdaysSkeleton />;
  }

  const now = today;
  const currentMonth = now.getMonth() + 1;
  const selectedMonth = selection?.month ?? currentMonth;
  const selectedYear = selection?.year ?? now.getFullYear();
  const selectedDay = selection?.day ?? null;
  const [heroDate, ...laterDates] = allDates;

  // Month tabs, search and upcoming dates show a month's next birthdays.
  function showUpcoming(month: number, day: number | null) {
    setSelection({
      month,
      year: calendarYear(month, now),
      day,
    });
  }

  function selectDay(day: number) {
    setSelection({
      month: selectedMonth,
      year: selectedYear,
      day: day === selectedDay ? null : day,
    });
  }

  function showMonth() {
    setSelection({
      month: selectedMonth,
      year: selectedYear,
      day: null,
    });
  }

  function changeSearch(value: string) {
    setSearch(value);

    const [bestMatch] = filterBirthdayStudents(birthdayStudents, value.trim());

    if (bestMatch) {
      showUpcoming(bestMatch.month, null);
    }
  }

  function changeMonth(offset: number) {
    const shown = new Date(selectedYear, selectedMonth - 1 + offset, 1);

    setSelection({
      month: shown.getMonth() + 1,
      year: shown.getFullYear(),
      day: null,
    });
  }

  // Upcoming dates come from every student, so the search could hide them.
  function jumpToDate(month: number, day: number) {
    setSearch("");
    showUpcoming(month, day);

    calendarRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <BirthdayHero
          date={heroDate}
          favoriteGiftsByStudentId={favoriteGiftsByStudentId}
        />

        <UpcomingList
          dates={laterDates.slice(0, UPCOMING_DATE_COUNT)}
          onSelectDate={jumpToDate}
        />
      </div>

      <section ref={calendarRef} className="flex scroll-mt-4 flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">
            {t("tools.birthdays.calendarTitle")}
          </h2>

          <FilterBar search={search} onSearchChange={changeSearch} />
        </div>

        {trimmedSearch && (
          <SearchResults
            results={filteredStudents.slice(0, SEARCH_RESULT_LIMIT)}
            onSelectDate={showUpcoming}
          />
        )}

        <MonthTabs
          selectedMonth={selectedMonth}
          currentMonth={currentMonth}
          countByMonth={countByMonth(filteredStudents)}
          onSelectMonth={(month) => showUpcoming(month, null)}
        />

        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_26rem]">
          <div className="rounded-xl border bg-card p-3 sm:p-4">
            <MonthCalendar
              month={selectedMonth}
              year={selectedYear}
              birthdaysByDate={filteredByDate}
              today={today}
              selectedDay={selectedDay}
              onSelectDay={selectDay}
              onChangeMonth={changeMonth}
            />
          </div>

          <BirthdayList
            month={selectedMonth}
            year={selectedYear}
            day={selectedDay}
            today={today}
            dates={filteredDates}
            favoriteGiftsByStudentId={favoriteGiftsByStudentId}
            onShowMonth={showMonth}
          />
        </div>
      </section>
    </div>
  );
}
