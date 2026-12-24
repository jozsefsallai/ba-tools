"use client";

import { useQuery } from "convex/react";
import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useMemo, useRef, useState } from "react";
import {
  PinButton,
  PinnedStudents,
  usePinnedStudents,
} from "@/app/[locale]/cafe-visit-tracker/_components/pinned-students";
import {
  type CafeFilter,
  CafeFilterToggle,
  useCafeStudentAliases,
  useCycleFormatter,
} from "@/app/[locale]/cafe-visit-tracker/_components/shared";
import { VisitTrend } from "@/app/[locale]/cafe-visit-tracker/_components/visit-trend";
import {
  type DateRange,
  DateRangePicker,
} from "@/components/common/date-range-picker";
import { EmptyState } from "@/components/common/empty-state";
import { SearchBar } from "@/components/common/list-controls";
import { Readout } from "@/components/common/readout";
import { StaleContent } from "@/components/common/stale-content";
import { StudentIconTile } from "@/components/common/student-icon-tile";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useLastLoaded } from "@/hooks/use-last-loaded";
import { useScrollAnchor } from "@/hooks/use-scroll-anchor";
import { useStudents } from "@/hooks/use-students";
import {
  CAFES,
  type CafeNumber,
  emptyCafeCounts,
} from "@/lib/cafe-visits/cafes";
import {
  CAFE_DAY_MS,
  cafeDayOfDate,
  cafeDayStart,
  cafeMonthStart,
  dateOfCafeDay,
  FIRST_CAFE_CYCLE,
} from "@/lib/cafe-visits/cycles";
import {
  type CafeStudentStatistics,
  type FurnitureCopiesBucket,
  finalizeCafeStatistics,
  likelyRateRange,
} from "@/lib/cafe-visits/statistics";
import { browserTimeZone } from "@/lib/date";
import {
  normalizeStudentSearchQuery,
  orderStudentsByFuzzyNameQuery,
} from "@/lib/student-search-query";
import { cn } from "@/lib/utils";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

const ROWS_PAGE_SIZE = 25;

// Below this many cycles, rates swing too much to compare.
const FEW_CYCLES = 30;

const TREND_STUDENTS = 5;
const MIN_FURNITURE_SCALE = 0.1;

const PERIODS = [
  "all",
  "1",
  "3",
  "6",
  "12",
  "custom",
] as const;

type Period = (typeof PERIODS)[number];

type PresetPeriod = Exclude<Period, "custom">;

/** The starts of the first and the last game day, both included. */
type CafeDayRange = {
  first: number;
  last: number;
};

type CafeStatisticsViewProps = {
  accountId: Id<"cafeAccount">;
};

type FrequentVisitorsProps = {
  studentIds: string[];
  shown: number;
  onShowMore: () => void;
  renderRow: (studentId: string) => ReactNode;
};

type StudentRowProps = {
  rank?: number;
  entry: CafeStudentStatistics;
  maxVisits: number;
  showCafes: boolean;
  pinned: boolean;
  pinDisabled: boolean;
  onTogglePin: (button: HTMLElement) => void;
};

type FurnitureBucketsProps = {
  buckets: FurnitureCopiesBucket[];
  scale: number;
};

type FurnitureComparisonProps = {
  entries: CafeStudentStatistics[];
};

type StudentNameProps = {
  studentId: string;
};

type StudentTileProps = {
  studentId: string;
  className: string;
};

type VisitsBarProps = {
  visits: number;
  maxVisits: number;
  className?: string;
};

function emptyEntry(studentId: string): CafeStudentStatistics {
  return {
    studentId,
    visits: 0,
    rate: 0,
    visitsPerDay: 0,
    visitsByCafe: emptyCafeCounts(),
    lastVisit: 0,
    invites: {
      normal: 0,
      bonus: 0,
    },
  };
}

function combineBuckets(entries: CafeStudentStatistics[]) {
  const totals = new Map<number, FurnitureCopiesBucket>();

  for (const bucket of entries.flatMap((entry) => entry.furniture ?? [])) {
    const total = totals.get(bucket.copies);
    const cycles = (total?.cycles ?? 0) + bucket.cycles;
    const visits = (total?.visits ?? 0) + bucket.visits;

    totals.set(bucket.copies, {
      copies: bucket.copies,
      cycles,
      visits,
      rate: visits / cycles,
    });
  }

  return [
    ...totals.values(),
  ].sort((a, b) => a.copies - b.copies);
}

function formatPercent(rate: number) {
  return `${(rate * 100).toFixed(1)}%`;
}

function periodStart(period: PresetPeriod) {
  if (period === "all") {
    return undefined;
  }

  let month = cafeMonthStart(Date.now());

  for (let index = 1; index < Number(period); index++) {
    month = cafeMonthStart(month - 1);
  }

  return month;
}

export function CafeStatisticsView({ accountId }: CafeStatisticsViewProps) {
  const t = useTranslations();

  const studentAliases = useCafeStudentAliases();
  const formatCycle = useCycleFormatter();
  const { pinnedIds, full, togglePin } = usePinnedStudents(accountId);

  const keepInPlace = useScrollAnchor(pinnedIds);

  const [preset, setPreset] = useState<PresetPeriod>("all");
  const [customRange, setCustomRange] = useState<CafeDayRange | null>(null);
  const [cafeFilter, setCafeFilter] = useState<CafeFilter>("all");
  const [shown, setShown] = useState(ROWS_PAGE_SIZE);

  const openingCalendar = useRef(false);

  const period: Period = customRange ? "custom" : preset;
  const from = customRange ? customRange.first : periodStart(preset);
  const to = customRange ? customRange.last + CAFE_DAY_MS : undefined;

  const result = useQuery(api.cafeVisits.getStatistics, {
    accountId,
    from,
    to,
  });

  const loaded = useMemo(() => {
    if (!result) {
      return undefined;
    }

    return {
      months: result,
      from,
      to,
    };
  }, [
    result,
    from,
    to,
  ]);

  // The last period stays on the page, dimmed, until the picked one has loaded
  const current = useLastLoaded(loaded);
  const stale = !loaded;
  const months = current?.months;

  const cafe =
    cafeFilter === "all" ? undefined : (Number(cafeFilter) as CafeNumber);

  const statistics = useMemo(() => {
    if (!months) {
      return null;
    }

    return finalizeCafeStatistics(months, {
      cafe,
      studentAliases,
    });
  }, [
    months,
    cafe,
    studentAliases,
  ]);

  const visitors = useMemo(
    () => statistics?.students.filter((entry) => entry.visits > 0) ?? [],
    [
      statistics,
    ],
  );

  const trendIds = useMemo(() => {
    if (pinnedIds.length > 0) {
      return pinnedIds;
    }

    return visitors.slice(0, TREND_STUDENTS).map((entry) => entry.studentId);
  }, [
    pinnedIds,
    visitors,
  ]);

  if (!statistics || !current) {
    return null;
  }

  if (!stale && current.months.cycles === 0 && period === "all") {
    return (
      <EmptyState
        title={t("tools.cafeVisitTracker.statistics.empty")}
        description={t("tools.cafeVisitTracker.noVisitsHint")}
      />
    );
  }

  const maxVisits = visitors[0]?.visits ?? 0;

  const entries = new Map(
    statistics.students.map((entry) => [
      entry.studentId,
      entry,
    ]),
  );

  function handlePeriodChange(next: Period) {
    setShown(ROWS_PAGE_SIZE);

    if (next !== "custom") {
      setPreset(next);
      setCustomRange(null);
      return;
    }

    const now = Date.now();

    openingCalendar.current = true;

    setCustomRange({
      first: cafeDayStart(statistics?.firstCycle ?? periodStart(preset) ?? now),
      last: cafeDayStart(now),
    });
  }

  function handleRangeChange({ first, last }: DateRange) {
    setShown(ROWS_PAGE_SIZE);

    setCustomRange({
      first: cafeDayOfDate(first),
      last: cafeDayOfDate(last),
    });
  }

  function renderRow(studentId: string) {
    const rank = visitors.findIndex((entry) => entry.studentId === studentId);
    const pinned = pinnedIds.includes(studentId);

    return (
      <StudentRow
        key={studentId}
        rank={rank === -1 ? undefined : rank + 1}
        entry={entries.get(studentId) ?? emptyEntry(studentId)}
        maxVisits={maxVisits}
        showCafes={!cafe}
        pinned={pinned}
        pinDisabled={!pinned && full}
        onTogglePin={(button) => {
          keepInPlace(button);
          void togglePin(studentId);
        }}
      />
    );
  }

  const withFurniture = statistics.students.filter((entry) => entry.furniture);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <StaleContent stale={stale} className="w-full max-w-md">
          <Readout
            items={[
              {
                label: t("tools.cafeVisitTracker.trackedCycles"),
                value: statistics.trackedCycles.toLocaleString(),
              },
              {
                label: t("tools.cafeVisitTracker.totalVisits"),
                value: statistics.totalVisits.toLocaleString(),
              },
              {
                label: t("tools.cafeVisitTracker.statistics.uniqueVisitors"),
                value: visitors.length,
              },
              {
                label: t("tools.cafeVisitTracker.statistics.firstCycle"),
                value:
                  statistics.firstCycle === null
                    ? "—"
                    : formatCycle(statistics.firstCycle),
              },
            ]}
          />
        </StaleContent>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Select
              value={period}
              onValueChange={(value) => handlePeriodChange(value as Period)}
            >
              <SelectTrigger
                className="w-40"
                aria-label={t("tools.cafeVisitTracker.statistics.period")}
                title={
                  customRange
                    ? undefined
                    : t("tools.cafeVisitTracker.statistics.periodHint")
                }
              >
                <SelectValue />
              </SelectTrigger>

              <SelectContent
                onCloseAutoFocus={(event) => {
                  // Taking the focus back would close the calendar right away
                  if (openingCalendar.current) {
                    event.preventDefault();
                    openingCalendar.current = false;
                  }
                }}
              >
                {PERIODS.map((entry) => (
                  <SelectItem key={entry} value={entry}>
                    {t(`tools.cafeVisitTracker.statistics.periods.${entry}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <CafeFilterToggle value={cafeFilter} onChange={setCafeFilter} />
          </div>

          {customRange && (
            <DateRangePicker
              defaultOpen
              value={{
                first: dateOfCafeDay(customRange.first),
                last: dateOfCafeDay(customRange.last),
              }}
              onChange={handleRangeChange}
              min={dateOfCafeDay(FIRST_CAFE_CYCLE)}
              max={dateOfCafeDay(cafeDayStart(Date.now()))}
              hint={t("tools.cafeVisitTracker.statistics.rangeHint")}
            />
          )}
        </div>
      </div>

      {statistics.trackedCycles === 0 && (
        <p className="text-muted-foreground">
          {t("tools.cafeVisitTracker.statistics.emptyPeriod")}
        </p>
      )}

      {statistics.trackedCycles > 0 &&
        statistics.trackedCycles < FEW_CYCLES && (
          <p className="text-sm text-muted-foreground">
            {t("tools.cafeVisitTracker.statistics.fewCycles", {
              count: FEW_CYCLES,
            })}
          </p>
        )}

      {statistics.trackedCycles > 0 && (
        <PinnedStudents
          accountId={accountId}
          onPin={(studentId) => void togglePin(studentId)}
        >
          {pinnedIds.length > 0 && (
            <StaleContent stale={stale} className="flex flex-col">
              {pinnedIds.map(renderRow)}
            </StaleContent>
          )}
        </PinnedStudents>
      )}

      {trendIds.length > 0 && statistics.trackedCycles > 0 && (
        <VisitTrend
          accountId={accountId}
          studentIds={trendIds}
          from={current.from}
          to={current.to}
          cafe={cafe}
          stale={stale}
        />
      )}

      {visitors.length > 0 && (
        <StaleContent stale={stale}>
          <FrequentVisitors
            studentIds={visitors.map((entry) => entry.studentId)}
            shown={shown}
            onShowMore={() => setShown(shown + ROWS_PAGE_SIZE)}
            renderRow={renderRow}
          />
        </StaleContent>
      )}

      {withFurniture.length > 0 && (
        <StaleContent stale={stale}>
          <FurnitureComparison entries={withFurniture} />
        </StaleContent>
      )}
    </div>
  );
}

function FrequentVisitors({
  studentIds,
  shown,
  onShowMore,
  renderRow,
}: FrequentVisitorsProps) {
  const t = useTranslations();

  const { studentMap } = useStudents();

  const [search, setSearch] = useState("");

  const matches = useMemo(() => {
    if (!normalizeStudentSearchQuery(search)) {
      return studentIds;
    }

    const students = studentIds.flatMap((id) => studentMap[id] ?? []);
    const { ordered } = orderStudentsByFuzzyNameQuery(students, search);
    const found = new Set(ordered.map((student) => student.id));

    // In the order of their visits, not of how well they match
    return studentIds.filter((id) => found.has(id));
  }, [
    studentIds,
    studentMap,
    search,
  ]);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">
          {t("tools.cafeVisitTracker.statistics.mostFrequent")}
        </h2>

        <div className="w-full sm:w-72">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder={t("tools.cafeVisitTracker.searchStudent")}
          />
        </div>
      </div>

      {matches.length === 0 && (
        <p className="text-sm text-muted-foreground">{t("common.noResults")}</p>
      )}

      <div className="flex flex-col">
        {matches.slice(0, shown).map(renderRow)}
      </div>

      {matches.length > shown && (
        <Button variant="ghost" className="self-center" onClick={onShowMore}>
          {t("tools.cafeVisitTracker.showMore")}
        </Button>
      )}
    </section>
  );
}

function StudentTile({ studentId, className }: StudentTileProps) {
  const { studentMap } = useStudents();

  const student = studentMap[studentId];

  if (!student) {
    return <div className={cn("shrink-0 rounded-sm bg-muted", className)} />;
  }

  return <StudentIconTile student={student} className={className} />;
}

function VisitsBar({ visits, maxVisits, className }: VisitsBarProps) {
  return (
    <div className={cn("h-2 overflow-hidden rounded-full bg-muted", className)}>
      <div
        className="h-full rounded-full bg-primary"
        style={{
          width: `${(visits / Math.max(maxVisits, 1)) * 100}%`,
        }}
      />
    </div>
  );
}

function StudentName({ studentId }: StudentNameProps) {
  const { studentMap } = useStudents();

  const student = studentMap[studentId];

  return (
    <div className="flex min-w-0 items-center gap-3">
      <StudentTile studentId={studentId} className="size-10" />

      <span className="truncate font-medium">{student?.name ?? studentId}</span>
    </div>
  );
}

function StudentRow({
  rank,
  entry,
  maxVisits,
  showCafes,
  pinned,
  pinDisabled,
  onTogglePin,
}: StudentRowProps) {
  const t = useTranslations();

  const format = useFormatter();

  const { studentMap } = useStudents();

  const student = studentMap[entry.studentId];
  const name = student?.name ?? entry.studentId;
  const invites = entry.invites.normal + entry.invites.bonus;

  const perDay = t("tools.cafeVisitTracker.statistics.perDay", {
    visits: format.number(entry.visitsPerDay, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }),
  });

  const lastVisit =
    entry.lastVisit > 0 &&
    format.dateTime(entry.lastVisit, {
      dateStyle: "medium",
      timeZone: browserTimeZone(),
    });

  const details = showCafes
    ? CAFES.map((cafe) =>
        t("tools.cafeVisitTracker.statistics.byCafe", {
          cafe,
          visits: entry.visitsByCafe[cafe],
        }),
      )
    : [];

  if (invites > 0) {
    details.push(
      t("tools.cafeVisitTracker.statistics.invites", {
        count: invites,
      }),
    );
  }

  return (
    <div className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-x-3 border-b py-4 md:grid-cols-[2rem_minmax(0,14rem)_minmax(0,1fr)_9rem_7rem_auto] md:gap-x-4 md:py-2">
      <span className="font-nexon-football-gothic text-muted-foreground">
        {rank ?? "—"}
      </span>

      <div className="flex min-w-0 items-center gap-4 md:hidden">
        <StudentTile studentId={entry.studentId} className="size-12" />

        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 leading-5 font-medium">{name}</span>

            <span className="font-nexon-football-gothic">{entry.visits}</span>
          </div>

          <VisitsBar visits={entry.visits} maxVisits={maxVisits} />

          <div className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
            <span>
              {formatPercent(entry.rate)} · {perDay}
            </span>

            <span>{lastVisit}</span>
          </div>
        </div>
      </div>

      <div className="max-md:hidden">
        <StudentName studentId={entry.studentId} />
      </div>

      <div className="flex items-center gap-3 max-md:hidden">
        <VisitsBar
          visits={entry.visits}
          maxVisits={maxVisits}
          className="flex-1"
        />

        <span className="w-24 text-right text-sm">
          <span className="font-nexon-football-gothic text-base">
            {entry.visits}
          </span>{" "}
          <span className="text-muted-foreground">
            ({formatPercent(entry.rate)})
          </span>
        </span>

        <span className="w-20 text-right text-sm whitespace-nowrap">
          {perDay}
        </span>
      </div>

      <span className="text-sm text-muted-foreground max-md:hidden">
        {details.join(" · ")}
      </span>

      <span className="text-right text-sm text-muted-foreground max-md:hidden">
        {lastVisit}
      </span>

      <PinButton
        pinned={pinned}
        disabled={pinDisabled}
        name={name}
        onToggle={onTogglePin}
      />
    </div>
  );
}

function FurnitureBuckets({ buckets, scale }: FurnitureBucketsProps) {
  const t = useTranslations();

  function position(rate: number) {
    return Math.min(rate / scale, 1) * 100;
  }

  return (
    <div className="flex flex-col gap-1">
      {buckets.map((bucket) => {
        const { low, high } = likelyRateRange(bucket);

        return (
          <div
            key={bucket.copies}
            title={t("tools.cafeVisitTracker.statistics.likelyRange", {
              low: formatPercent(low),
              high: formatPercent(high),
            })}
            className={cn(
              "grid grid-cols-[7rem_minmax(0,1fr)_auto] items-center gap-4 text-sm max-sm:grid-cols-[1fr_auto] max-sm:gap-x-4 max-sm:gap-y-1",
              bucket.cycles < FEW_CYCLES && "opacity-50",
            )}
          >
            <span className="text-muted-foreground">
              {bucket.copies === 0
                ? t("tools.cafeVisitTracker.statistics.withoutFurniture")
                : t("tools.cafeVisitTracker.statistics.copies", {
                    count: bucket.copies,
                  })}
            </span>

            <div className="relative h-2 rounded-full bg-muted max-sm:order-last max-sm:col-span-2">
              <div
                className="absolute inset-y-0 rounded-full bg-primary"
                style={{
                  left: `${position(low)}%`,
                  right: `${100 - position(high)}%`,
                }}
              />

              <div
                className="absolute top-1/2 size-2.5 -translate-1/2 rounded-full bg-foreground ring-2 ring-background"
                style={{
                  left: `${position(bucket.rate)}%`,
                }}
              />
            </div>

            <span className="w-40 text-right">
              <span className="font-nexon-football-gothic text-base">
                {formatPercent(bucket.rate)}
              </span>{" "}
              <span className="text-muted-foreground">
                {t("tools.cafeVisitTracker.statistics.visitsOfCycles", {
                  visits: bucket.visits,
                  cycles: bucket.cycles,
                })}
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

function FurnitureComparison({ entries }: FurnitureComparisonProps) {
  const t = useTranslations();

  const combined = combineBuckets(entries);

  // A student whose copies never changed has nothing to compare on their own
  const compared = entries.filter(
    (entry) => entry.furniture && entry.furniture.length > 1,
  );

  if (combined.length < 2) {
    return null;
  }

  // Ranges from few cycles are so wide that they'd squeeze all the others
  const scale = Math.max(
    MIN_FURNITURE_SCALE,
    ...[
      ...combined,
      ...compared.flatMap((entry) => entry.furniture ?? []),
    ]
      .filter((bucket) => bucket.cycles >= FEW_CYCLES)
      .map((bucket) => likelyRateRange(bucket).high),
  );

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="font-semibold">
          {t("tools.cafeVisitTracker.statistics.furnitureTitle")}
        </h2>

        <p className="text-sm text-muted-foreground">
          {t("tools.cafeVisitTracker.statistics.furnitureHint")}
        </p>

        <p className="text-sm text-muted-foreground">
          {t("tools.cafeVisitTracker.statistics.furnitureRangeHint", {
            count: FEW_CYCLES,
          })}
        </p>
      </div>

      <div className="grid items-center gap-x-6 gap-y-2 border-b py-3 md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
        <h3 className="text-sm font-medium">
          {t("tools.cafeVisitTracker.statistics.furnitureCombined")}
        </h3>

        <FurnitureBuckets buckets={combined} scale={scale} />
      </div>

      <div className="flex flex-col">
        {compared.map((entry) => (
          <div
            key={entry.studentId}
            className="grid items-center gap-x-6 gap-y-2 border-b py-3 md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]"
          >
            <StudentName studentId={entry.studentId} />

            <FurnitureBuckets buckets={entry.furniture ?? []} scale={scale} />
          </div>
        ))}
      </div>
    </section>
  );
}
