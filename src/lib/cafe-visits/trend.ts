import type { CafeNumber } from "@/lib/cafe-visits/cafes";
import {
  CAFE_CYCLES_PER_DAY,
  CAFE_DAY_MS,
  cafeDayStart,
  cafeMonthsBetween,
} from "@/lib/cafe-visits/cycles";
import type {
  CafeStudentMonth,
  CafeVisitRecord,
} from "@/lib/cafe-visits/statistics";

export type CafeTrendPoint = {
  time: number;
  rates: Record<string, number | null>;
};

type StudentIds = {
  studentIds: string[];
  studentAliases: Map<string, string>;
};

type MonthlyTrendOptions = StudentIds & {
  months: CafeStudentMonth[];
  cafe?: CafeNumber;
};

type DailyTrendOptions = StudentIds & {
  visits: CafeVisitRecord[];
  cafe?: CafeNumber;
};

export function withStudentModes(
  studentIds: string[],
  studentAliases: Map<string, string>,
) {
  const others = [
    ...studentAliases,
  ]
    .filter(([, first]) => studentIds.includes(first))
    .map(([other]) => other);

  return [
    ...studentIds,
    ...others,
  ];
}

export function monthlyTrend({
  months,
  studentIds,
  studentAliases,
  cafe,
}: MonthlyTrendOptions): CafeTrendPoint[] {
  const last = months.at(-1);

  if (!last) {
    return [];
  }

  const picked = withStudentModes(studentIds, studentAliases);

  const byMonth = new Map(
    months.map((month) => [
      month.month,
      month,
    ]),
  );

  return cafeMonthsBetween(months[0].month, last.month).map((time) => {
    const month = byMonth.get(time);
    const cafes = month?.cafes.filter(
      (_, index) => !cafe || index === cafe - 1,
    );
    const cycles = (cafe ? cafes?.[0]?.cycles : month?.cycles) ?? 0;

    return {
      time,
      rates: Object.fromEntries(
        studentIds.map((studentId) => {
          if (!cafes || cycles === 0) {
            return [
              studentId,
              null,
            ];
          }

          let visits = 0;

          for (const [index, id] of picked.entries()) {
            if ((studentAliases.get(id) ?? id) === studentId) {
              visits += cafes.reduce(
                (sum, stats) => sum + stats.visits[index],
                0,
              );
            }
          }

          return [
            studentId,
            (visits / cycles) * CAFE_CYCLES_PER_DAY,
          ];
        }),
      ),
    };
  });
}

export function dailyTrend({
  visits,
  studentIds,
  studentAliases,
  cafe,
}: DailyTrendOptions): CafeTrendPoint[] {
  const counted = visits
    .filter((visit) => !cafe || visit.cafe === cafe)
    .sort((a, b) => a.cycleStart - b.cycleStart);

  const last = counted.at(-1);

  if (!last) {
    return [];
  }

  const cycles = new Set<number>();
  const counts = new Map<string, number>();
  const points: CafeTrendPoint[] = [];

  let next = 0;

  for (
    let day = cafeDayStart(counted[0].cycleStart);
    day <= last.cycleStart;
    day += CAFE_DAY_MS
  ) {
    while (
      next < counted.length &&
      counted[next].cycleStart < day + CAFE_DAY_MS
    ) {
      cycles.add(counted[next].cycleStart);

      for (const id of counted[next].studentIds) {
        const studentId = studentAliases.get(id) ?? id;

        counts.set(studentId, (counts.get(studentId) ?? 0) + 1);
      }

      next += 1;
    }

    points.push({
      time: day,
      rates: Object.fromEntries(
        studentIds.map((studentId) => [
          studentId,
          ((counts.get(studentId) ?? 0) / cycles.size) * CAFE_CYCLES_PER_DAY,
        ]),
      ),
    });
  }

  return points;
}
