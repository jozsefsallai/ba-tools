import type { Infer } from "convex/values";
import {
  CAFES,
  type CafeNumber,
  emptyCafeCounts,
} from "@/lib/cafe-visits/cafes";
import { CAFE_CYCLES_PER_DAY } from "@/lib/cafe-visits/cycles";
import type { Doc } from "~convex/dataModel";
import {
  type cafeMonthStats,
  type cafeMonthTotals,
  FURNITURE_COUNTS,
  STUDENT_COUNTS,
} from "~convex-lib/cafeStats";

// Statistics are built per game month in Convex (`buildCafeMonth`), whenever an
// account's records in that month change, and the months asked for are added
// up when they're read (`combineCafeMonths`, then `finalizeCafeStatistics`).
// Reading them never touches the visits themselves.

const RANGE_Z = 1.96;

export type CafeVisitRecord = Pick<
  Doc<"cafeVisit">,
  "cafe" | "cycleStart" | "studentIds"
>;

export type CafeInviteRecord = Pick<
  Doc<"cafeInvite">,
  "cafe" | "kind" | "studentId"
>;

export type CafeFurnitureRecord = Pick<
  Doc<"cafeFurniture">,
  "cafe" | "count" | "placedOn" | "removedOn" | "studentIds"
>;

export type CafeMonthStats = Infer<typeof cafeMonthStats>;

export type CafeMonthTotals = Infer<typeof cafeMonthTotals>;

export type CafeMonth = {
  month: number;
  cycles: number;
  cafes: CafeMonthStats[];
};

export type CafeStudentMonth = {
  month: number;
  cycles: number;
  cafes: {
    cycles: number;
    visits: number[];
  }[];
};

type StudentTotals = {
  studentId: string;
  visits: number;
  lastVisit: number;
  normalInvites: number;
  bonusInvites: number;
};

type FurnitureBucketTotals = {
  studentId: string;
  copies: number;
  cycles: number;
  visits: number;
};

export type CafePeriodStats = Omit<
  CafeMonthStats,
  "studentIds" | "studentCounts" | "furnitureStudentIds" | "furnitureCounts"
> & {
  students: StudentTotals[];
  furniture: FurnitureBucketTotals[];
};

export type FurnitureCopiesBucket = {
  copies: number;
  cycles: number;
  visits: number;
  rate: number;
};

export type CafeStudentStatistics = {
  studentId: string;
  visits: number;
  rate: number;
  visitsPerDay: number;
  visitsByCafe: Record<CafeNumber, number>;
  lastVisit: number;
  invites: {
    normal: number;
    bonus: number;
  };
  furniture?: FurnitureCopiesBucket[];
};

export type CafeStatistics = {
  trackedCycles: number;
  totalVisits: number;
  firstCycle: number | null;
  lastCycle: number | null;
  students: CafeStudentStatistics[];
};

type FinalizeOptions = {
  cafe?: CafeNumber;
  /** From `getStudentModeAliases`: the cafe treats both modes as one student. */
  studentAliases?: Map<string, string>;
};

type CombinedCafeMonths = ReturnType<typeof combineCafeMonths>;

function rate(visits: number, cycles: number) {
  return cycles === 0 ? 0 : visits / cycles;
}

// The 95% Wilson score interval, which holds up with few cycles and rates near 0
export function likelyRateRange({
  cycles,
  rate: observed,
}: Pick<FurnitureCopiesBucket, "cycles" | "rate">) {
  const spread = RANGE_Z ** 2 / cycles;
  const middle = (observed + spread / 2) / (1 + spread);

  const reach =
    (RANGE_Z / (1 + spread)) *
    Math.sqrt((observed * (1 - observed) + spread / 4) / cycles);

  return {
    low: Math.max(0, middle - reach),
    high: Math.min(1, middle + reach),
  };
}

function minOf(a: number | null, b: number | null) {
  if (a === null) {
    return b;
  }

  return b === null ? a : Math.min(a, b);
}

function maxOf(a: number | null, b: number | null) {
  if (a === null) {
    return b;
  }

  return b === null ? a : Math.max(a, b);
}

function placedCopies(
  placements: CafeFurnitureRecord[],
  cafe: CafeNumber,
  cycleStart: number,
) {
  const copies = new Map<string, number>();

  for (const placement of placements) {
    // Visitors are picked when a cycle starts, before anything placed during it
    const placed =
      placement.cafe === cafe &&
      placement.placedOn < cycleStart &&
      (placement.removedOn === undefined || placement.removedOn >= cycleStart);

    if (!placed) {
      continue;
    }

    for (const studentId of placement.studentIds) {
      copies.set(studentId, (copies.get(studentId) ?? 0) + placement.count);
    }
  }

  return copies;
}

function emptyPeriodStats(): CafePeriodStats {
  return {
    cycles: 0,
    visits: 0,
    invites: 0,
    firstCycle: null,
    lastCycle: null,
    students: [],
    furniture: [],
  };
}

function packMonth({
  students,
  furniture,
  ...totals
}: CafePeriodStats): CafeMonthStats {
  return {
    ...totals,
    studentIds: students.map((entry) => entry.studentId),
    studentCounts: students.flatMap((entry) => [
      entry.visits,
      entry.lastVisit,
      entry.normalInvites,
      entry.bonusInvites,
    ]),
    furnitureStudentIds: furniture.map((bucket) => bucket.studentId),
    furnitureCounts: furniture.flatMap((bucket) => [
      bucket.copies,
      bucket.cycles,
      bucket.visits,
    ]),
  };
}

/**
 * One month's statistics. Furniture buckets only cover the cycles with copies
 * out: `finalizeCafeStatistics` works out the ones without from the totals, so
 * a month doesn't depend on furniture placed in other months.
 */
export function buildCafeMonth({
  visits,
  invites,
  placements,
}: {
  visits: CafeVisitRecord[];
  invites: CafeInviteRecord[];
  placements: CafeFurnitureRecord[];
}): CafeMonthStats[] {
  return CAFES.map((cafe) => {
    const stats = emptyPeriodStats();
    const students = new Map<string, StudentTotals>();
    const buckets = new Map<string, FurnitureBucketTotals>();

    function studentEntry(studentId: string) {
      let entry = students.get(studentId);

      if (!entry) {
        entry = {
          studentId,
          visits: 0,
          lastVisit: 0,
          normalInvites: 0,
          bonusInvites: 0,
        };

        students.set(studentId, entry);
      }

      return entry;
    }

    for (const visit of visits) {
      if (visit.cafe !== cafe) {
        continue;
      }

      stats.cycles += 1;
      stats.visits += visit.studentIds.length;
      stats.firstCycle = minOf(stats.firstCycle, visit.cycleStart);
      stats.lastCycle = maxOf(stats.lastCycle, visit.cycleStart);

      for (const studentId of visit.studentIds) {
        const entry = studentEntry(studentId);

        entry.visits += 1;
        entry.lastVisit = Math.max(entry.lastVisit, visit.cycleStart);
      }

      const placed = placedCopies(placements, cafe, visit.cycleStart);

      for (const [studentId, count] of placed) {
        const key = `${studentId}:${count}`;

        const bucket = buckets.get(key) ?? {
          studentId,
          copies: count,
          cycles: 0,
          visits: 0,
        };

        buckets.set(key, bucket);
        bucket.cycles += 1;

        if (visit.studentIds.includes(studentId)) {
          bucket.visits += 1;
        }
      }
    }

    for (const invite of invites) {
      if (invite.cafe !== cafe) {
        continue;
      }

      stats.invites += 1;

      const entry = studentEntry(invite.studentId);

      if (invite.kind === "normal") {
        entry.normalInvites += 1;
      } else {
        entry.bonusInvites += 1;
      }
    }

    stats.students = [
      ...students.values(),
    ];

    stats.furniture = [
      ...buckets.values(),
    ];

    return packMonth(stats);
  });
}

export function cafeMonthTotalsOf(
  month: number,
  visits: Pick<CafeVisitRecord, "cycleStart" | "studentIds">[],
  invites: number,
): CafeMonthTotals {
  const cycles = visits.map((visit) => visit.cycleStart);

  return {
    month,
    cycles: new Set(cycles).size,
    visits: visits.reduce((sum, visit) => sum + visit.studentIds.length, 0),
    invites,
    firstCycle: cycles.length ? Math.min(...cycles) : null,
    lastCycle: cycles.length ? Math.max(...cycles) : null,
  };
}

export function combineCafeMonths(months: CafeMonth[]) {
  let cycles = 0;

  const cafes = CAFES.map((_, index) => {
    const total = emptyPeriodStats();
    const students = new Map<string, StudentTotals>();
    const buckets = new Map<string, FurnitureBucketTotals>();

    for (const month of months) {
      const stats = month.cafes[index];

      // A month built before this cafe was added
      if (!stats) {
        continue;
      }

      total.cycles += stats.cycles;
      total.visits += stats.visits;
      total.invites += stats.invites;
      total.firstCycle = minOf(total.firstCycle, stats.firstCycle);
      total.lastCycle = maxOf(total.lastCycle, stats.lastCycle);

      for (const [at, studentId] of stats.studentIds.entries()) {
        const [visits, lastVisit, normalInvites, bonusInvites] =
          stats.studentCounts.slice(
            at * STUDENT_COUNTS,
            (at + 1) * STUDENT_COUNTS,
          );

        const entry = students.get(studentId) ?? {
          studentId,
          visits: 0,
          lastVisit: 0,
          normalInvites: 0,
          bonusInvites: 0,
        };

        students.set(studentId, entry);
        entry.visits += visits;
        entry.lastVisit = Math.max(entry.lastVisit, lastVisit);
        entry.normalInvites += normalInvites;
        entry.bonusInvites += bonusInvites;
      }

      for (const [at, studentId] of stats.furnitureStudentIds.entries()) {
        const [copies, bucketCycles, visits] = stats.furnitureCounts.slice(
          at * FURNITURE_COUNTS,
          (at + 1) * FURNITURE_COUNTS,
        );

        const key = `${studentId}:${copies}`;

        const bucket = buckets.get(key) ?? {
          studentId,
          copies,
          cycles: 0,
          visits: 0,
        };

        buckets.set(key, bucket);
        bucket.cycles += bucketCycles;
        bucket.visits += visits;
      }
    }

    total.students = [
      ...students.values(),
    ];

    total.furniture = [
      ...buckets.values(),
    ];

    return total;
  });

  for (const month of months) {
    cycles += month.cycles;
  }

  return {
    cycles,
    cafes,
  };
}

export function pickStudentMonth(
  { month, cycles, cafes }: CafeMonth,
  studentIds: string[],
): CafeStudentMonth {
  return {
    month,
    cycles,
    cafes: cafes.map((stats) => ({
      cycles: stats.cycles,
      visits: studentIds.map((studentId) => {
        const at = stats.studentIds.indexOf(studentId);

        return at === -1 ? 0 : stats.studentCounts[at * STUDENT_COUNTS];
      }),
    })),
  };
}

export function finalizeCafeStatistics(
  period: CombinedCafeMonths,
  { cafe, studentAliases = new Map() }: FinalizeOptions = {},
): CafeStatistics {
  const cafes = CAFES.filter((entry) => !cafe || entry === cafe);
  const students = new Map<string, CafeStudentStatistics>();
  const buckets = new Map<string, Map<number, FurnitureCopiesBucket>>();

  function studentEntry(id: string) {
    const studentId = studentAliases.get(id) ?? id;
    let entry = students.get(studentId);

    if (!entry) {
      entry = {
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

      students.set(studentId, entry);
    }

    return entry;
  }

  // A student is in one cafe at a time, so with both cafes counted a cycle is
  // one chance to visit, not two
  const trackedCycles = cafe ? period.cafes[cafe - 1].cycles : period.cycles;

  let cafeCycles = 0;
  let totalVisits = 0;
  let firstCycle: number | null = null;
  let lastCycle: number | null = null;

  for (const number of cafes) {
    const stats = period.cafes[number - 1];

    cafeCycles += stats.cycles;
    totalVisits += stats.visits;
    firstCycle = minOf(firstCycle, stats.firstCycle);
    lastCycle = maxOf(lastCycle, stats.lastCycle);

    for (const month of stats.students) {
      const entry = studentEntry(month.studentId);

      entry.visits += month.visits;
      entry.visitsByCafe[number] += month.visits;
      entry.lastVisit = Math.max(entry.lastVisit, month.lastVisit);
      entry.invites.normal += month.normalInvites;
      entry.invites.bonus += month.bonusInvites;
    }

    for (const month of stats.furniture) {
      const studentId = studentAliases.get(month.studentId) ?? month.studentId;
      const studentBuckets = buckets.get(studentId) ?? new Map();

      buckets.set(studentId, studentBuckets);

      const bucket = studentBuckets.get(month.copies) ?? {
        copies: month.copies,
        cycles: 0,
        visits: 0,
        rate: 0,
      };

      studentBuckets.set(month.copies, bucket);
      bucket.cycles += month.cycles;
      bucket.visits += month.visits;
    }
  }

  for (const [studentId, studentBuckets] of buckets) {
    const entry = studentEntry(studentId);

    const without: FurnitureCopiesBucket = {
      copies: 0,
      cycles: cafeCycles,
      visits: entry.visits,
      rate: 0,
    };

    for (const bucket of studentBuckets.values()) {
      without.cycles -= bucket.cycles;
      without.visits -= bucket.visits;
    }

    entry.furniture = [
      without,
      ...studentBuckets.values(),
    ]
      .filter((bucket) => bucket.cycles > 0)
      .map((bucket) => ({
        ...bucket,
        rate: rate(bucket.visits, bucket.cycles),
      }))
      .sort((a, b) => a.copies - b.copies);
  }

  return {
    trackedCycles,
    totalVisits,
    firstCycle,
    lastCycle,
    students: [
      ...students.values(),
    ]
      .map((entry) => ({
        ...entry,
        rate: rate(entry.visits, trackedCycles),
        visitsPerDay: rate(entry.visits, trackedCycles) * CAFE_CYCLES_PER_DAY,
      }))
      .sort(
        (a, b) =>
          b.visits - a.visits ||
          b.invites.normal +
            b.invites.bonus -
            (a.invites.normal + a.invites.bonus) ||
          b.lastVisit - a.lastVisit,
      ),
  };
}
