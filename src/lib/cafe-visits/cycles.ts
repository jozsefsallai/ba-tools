const HOUR = 60 * 60 * 1000;

export const CAFE_CYCLE_MS = 12 * HOUR;
export const CAFE_DAY_MS = 24 * HOUR;
export const CAFE_CYCLES_PER_DAY = CAFE_DAY_MS / CAFE_CYCLE_MS;

// 04:00 JST is 19:00 UTC, which both servers reset at. Visitors change again
// twelve hours later, at 16:00 JST (07:00 UTC).
const RESET_OFFSET_MS = 19 * HOUR;

// Statistics are kept per game month: the days of a calendar month in JST,
// each starting at its 04:00 reset. 04:00 JST on a day is 19:00 UTC on the day
// before, five hours before that day in UTC.
const DATE_OFFSET_MS = 5 * HOUR;
const JST_OFFSET_MS = 9 * HOUR;

// 04:00 JST on February 4, 2021, the day Blue Archive was released in Japan
export const FIRST_CAFE_CYCLE = Date.UTC(2021, 1, 3, 19);

function floorTo(ms: number, period: number) {
  return Math.floor((ms - RESET_OFFSET_MS) / period) * period + RESET_OFFSET_MS;
}

export function cafeCycleStart(ms: number) {
  return floorTo(ms, CAFE_CYCLE_MS);
}

export function cafeDayStart(ms: number) {
  return floorTo(ms, CAFE_DAY_MS);
}

/** Takes the date in local time, which is how calendars give it. */
export function cafeDayOfDate(date: Date) {
  return (
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) -
    DATE_OFFSET_MS
  );
}

export function dateOfCafeDay(dayStart: number) {
  const date = new Date(dayStart + DATE_OFFSET_MS);

  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

export function isCafeCycleStart(ms: number) {
  return Number.isInteger(ms) && cafeCycleStart(ms) === ms;
}

export function currentCafeCycleStart() {
  return cafeCycleStart(Date.now());
}

export function cafeMonthStart(ms: number) {
  const date = new Date(cafeDayStart(ms) + JST_OFFSET_MS);

  return (
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) - DATE_OFFSET_MS
  );
}

export function nextCafeMonthStart(monthStart: number) {
  const date = new Date(monthStart + DATE_OFFSET_MS);

  return (
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1) - DATE_OFFSET_MS
  );
}

export function cafeMonthsBetween(from: number, to: number) {
  const months: number[] = [];

  for (
    let month = cafeMonthStart(from);
    month <= to;
    month = nextCafeMonthStart(month)
  ) {
    months.push(month);
  }

  return months;
}
