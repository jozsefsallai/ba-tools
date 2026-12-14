"use client";

import { usePaginatedQuery, useQuery } from "convex/react";
import { addDays, format, startOfDay, subDays } from "date-fns";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PVPMatchGroup } from "@/app/[locale]/pvp/_components/pvp-match-group";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useRouter } from "@/i18n/navigation";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

const DAY_PAGE_SIZE = 30;
const AGENDA_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export type PVPMatchesListProps = {
  seasonId: Id<"pvpSeason">;
  hideEmptyDays?: boolean;
  seasonNumber?: number;
};

type PVPMatchDayProps = {
  seasonId: Id<"pvpSeason">;
  day: Date;
  hideEmptyDays: boolean;
  onStateChange: (dayTimestamp: number, hasMatches: boolean | null) => void;
  seasonNumber?: number;
};

export function parsePvpAgendaDate(value: string | null): Date {
  const match = value ? AGENDA_DATE_PATTERN.exec(value) : null;

  if (!match) {
    return startOfDay(new Date());
  }

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);

  // Dates past the end of a month roll over into the next one.
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month ||
    date.getDate() !== day
  ) {
    return startOfDay(new Date());
  }

  return startOfDay(date);
}

function PVPMatchDay({
  seasonId,
  day,
  hideEmptyDays,
  onStateChange,
  seasonNumber,
}: PVPMatchDayProps) {
  const dayStart = startOfDay(day).getTime();

  // Not startOfDay(day) + 1 day: where DST starts at midnight, the day starts
  // at 01:00, and the next day's start would carry that hour over.
  const dayEnd = startOfDay(addDays(day, 1)).getTime();

  const { results, status, loadMore } = usePaginatedQuery(
    api.pvp.getMatchesForDay,
    {
      seasonId,
      dayStart,
      dayEnd,
    },
    {
      initialNumItems: DAY_PAGE_SIZE,
    },
  );

  const dayStats = useQuery(api.pvp.getDayStats, {
    seasonId,
    dayStart,
    dayEnd,
  });

  useEffect(() => {
    onStateChange(
      dayStart,
      status === "LoadingFirstPage" ? null : results.length > 0,
    );
  }, [
    dayStart,
    onStateChange,
    results.length,
    status,
  ]);

  if (status === "LoadingFirstPage") {
    return null;
  }

  if (hideEmptyDays && results.length === 0 && status === "Exhausted") {
    return null;
  }

  return (
    <PVPMatchGroup
      seasonId={seasonId}
      seasonNumber={seasonNumber}
      group={{
        dayTimestamp: dayStart,
        matches: results,
      }}
      stats={dayStats}
      paginationStatus={status}
      loadMore={loadMore}
    />
  );
}

export function PVPMatchesList({
  seasonId,
  hideEmptyDays = false,
  seasonNumber,
}: PVPMatchesListProps) {
  const t = useTranslations();

  const router = useRouter();

  const searchParams = useSearchParams();

  const [calendarOpen, setCalendarOpen] = useState(false);

  const [dayStates, setDayStates] = useState<Record<number, boolean | null>>(
    {},
  );

  const selectedEnd = parsePvpAgendaDate(searchParams.get("end"));
  const rangeKey = selectedEnd.getTime();

  const days = useMemo(
    () =>
      Array.from(
        {
          length: 7,
        },
        (_, index) => subDays(selectedEnd, index),
      ),
    [
      selectedEnd,
    ],
  );

  useEffect(() => {
    setDayStates({});
  }, [
    rangeKey,
  ]);

  const handleDayStateChange = useCallback(
    (dayTimestamp: number, hasMatches: boolean | null) => {
      setDayStates((current) => {
        if (current[dayTimestamp] === hasMatches) {
          return current;
        }

        return {
          ...current,
          [dayTimestamp]: hasMatches,
        };
      });
    },
    [],
  );

  function setEnd(date: Date) {
    const params = new URLSearchParams(searchParams.toString());

    params.set("end", format(date, "yyyy-MM-dd"));
    router.push(`?${params.toString()}`);
  }

  const hasLoadingDay = days.some(
    (day) => dayStates[startOfDay(day).getTime()] == null,
  );

  const hasMatches = Object.values(dayStates).some((value) => value === true);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 max-md:grid max-md:grid-cols-2">
        <Button
          variant="outline"
          onClick={() => setEnd(subDays(selectedEnd, 7))}
          className="max-md:order-1"
        >
          <ChevronLeftIcon /> {t("tools.pvp.season.previousDays")}
        </Button>

        <div className="flex flex-wrap items-center gap-2 max-md:order-3 max-md:col-span-2 max-md:grid max-md:grid-cols-2">
          <Button variant="outline" onClick={() => setEnd(new Date())}>
            {t("tools.pvp.season.today")}
          </Button>

          <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline">
                {t("tools.pvp.season.jumpToDate")}
              </Button>
            </PopoverTrigger>

            <PopoverContent className="w-auto p-0" align="center">
              <Calendar
                mode="single"
                selected={selectedEnd}
                defaultMonth={selectedEnd}
                captionLayout="dropdown"
                onSelect={(date) => {
                  if (date) {
                    setCalendarOpen(false);
                    setEnd(date);
                  }
                }}
              />
            </PopoverContent>
          </Popover>
        </div>

        <Button
          variant="outline"
          onClick={() => setEnd(addDays(selectedEnd, 7))}
          className="max-md:order-2"
        >
          {t("tools.pvp.season.nextDays")} <ChevronRightIcon />
        </Button>
      </div>

      {days.map((day) => (
        <PVPMatchDay
          key={startOfDay(day).getTime()}
          seasonId={seasonId}
          day={day}
          hideEmptyDays={hideEmptyDays}
          seasonNumber={seasonNumber}
          onStateChange={handleDayStateChange}
        />
      ))}

      {hideEmptyDays && !hasLoadingDay && !hasMatches && (
        <p className="rounded border border-dashed p-4 text-sm text-muted-foreground">
          {t("tools.pvp.season.noMatchesInRange")}
        </p>
      )}
    </div>
  );
}
