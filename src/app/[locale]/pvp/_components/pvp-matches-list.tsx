"use client";

import { usePaginatedQuery, useQuery } from "convex/react";
import { addDays, format, isSameDay, startOfDay, subDays } from "date-fns";
import {
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { PVPMatchGroup } from "@/app/[locale]/pvp/_components/pvp-match-group";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { useUserPreferences } from "@/hooks/use-preferences";
import { useRouter } from "@/i18n/navigation";
import { browserTimeZone } from "@/lib/date";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

const DAY_PAGE_SIZE = 30;
const AGENDA_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export type PVPMatchesListProps = {
  seasonId: Id<"pvpSeason">;
  seasonNumber?: number;
};

type PVPMatchDayProps = {
  seasonId: Id<"pvpSeason">;
  day: Date;
  hideEmptyDays: boolean;
  onStateChange: (dayTimestamp: number, hasMatches: boolean | null) => void;
  seasonNumber?: number;
};

function parsePvpAgendaDate(value: string | null): Date {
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
  seasonNumber,
}: PVPMatchesListProps) {
  const t = useTranslations();

  const formatter = useFormatter();

  const { preferences, savePreferences } = useUserPreferences();

  const router = useRouter();

  const searchParams = useSearchParams();

  const [calendarOpen, setCalendarOpen] = useState(false);

  const [dayStates, setDayStates] = useState<Record<number, boolean | null>>(
    {},
  );

  const hideEmptyDays = preferences.pvp.hideEmptyAgendaDays;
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

  async function setHideEmptyDays(checked: boolean) {
    try {
      await savePreferences({
        ...preferences,
        pvp: {
          ...preferences.pvp,
          hideEmptyAgendaDays: checked,
        },
      });
    } catch (error) {
      console.error(error);
      toast.error(t("common.userPreferences.toasts.saveFailed"));
    }
  }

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
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-lg border p-3">
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          <Button
            variant="outline"
            size="icon"
            aria-label={t("tools.pvp.season.previousDays")}
            title={t("tools.pvp.season.previousDays")}
            onClick={() => setEnd(subDays(selectedEnd, 7))}
          >
            <ChevronLeftIcon />
          </Button>

          <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className="tabular-nums max-sm:flex-1 max-sm:has-[>svg]:px-2"
                title={t("tools.pvp.season.jumpToDate")}
              >
                <CalendarDaysIcon className="text-muted-foreground max-sm:hidden" />

                {formatter.dateTimeRange(subDays(selectedEnd, 6), selectedEnd, {
                  dateStyle: "medium",
                  timeZone: browserTimeZone(),
                })}
              </Button>
            </PopoverTrigger>

            <PopoverContent className="w-auto p-0" align="start">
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

          <Button
            variant="outline"
            size="icon"
            aria-label={t("tools.pvp.season.nextDays")}
            title={t("tools.pvp.season.nextDays")}
            onClick={() => setEnd(addDays(selectedEnd, 7))}
          >
            <ChevronRightIcon />
          </Button>

          <Button
            variant="ghost"
            disabled={isSameDay(selectedEnd, new Date())}
            onClick={() => setEnd(new Date())}
          >
            {t("tools.pvp.season.today")}
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Switch
            id="pvp-hide-empty-days"
            checked={hideEmptyDays}
            onCheckedChange={(checked) => void setHideEmptyDays(checked)}
          />

          <Label htmlFor="pvp-hide-empty-days">
            {t("tools.pvp.season.hideEmptyDays")}
          </Label>
        </div>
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
