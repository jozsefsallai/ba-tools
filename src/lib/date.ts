export const JST_OFFSET = 9; // JST is UTC+9, in hours

export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function dateToJST(date: Date): Date {
  return new Date(date.getTime() + JST_OFFSET * 60 * 60 * 1000);
}

export function currentTimeJST(): Date {
  return dateToJST(new Date());
}

function getStartOfInterval(
  jstNow: Date,
  intervalHours: number,
  anchorHour: number,
): Date {
  const year = jstNow.getUTCFullYear();
  const month = jstNow.getUTCMonth();
  const date = jstNow.getUTCDate();
  const hour = jstNow.getUTCHours();

  const hoursSinceAnchor = (hour - anchorHour + 24) % 24;

  const snappedHoursSinceAnchor =
    Math.floor(hoursSinceAnchor / intervalHours) * intervalHours;

  const targetJstHour = anchorHour + snappedHoursSinceAnchor;
  let targetDate = date;

  if (hour < anchorHour && targetJstHour >= anchorHour) {
    targetDate -= 1;
  }

  return new Date(
    Date.UTC(year, month, targetDate, targetJstHour - JST_OFFSET, 0, 0),
  );
}

// Every 3 hours from 01:00 JST
export function currentClosestCafeHeadpatBreakpointJST(): Date {
  return getStartOfInterval(currentTimeJST(), 3, 1);
}

// Every 12 hours from 04:00 JST
export function currentClosestCafeBreakpointJST(): Date {
  return getStartOfInterval(currentTimeJST(), 12, 4);
}

// The daily reset, 04:00 JST
export function resetTimeForDateJST(jstDate: Date): Date {
  return getStartOfInterval(jstDate, 24, 4);
}

export function currentResetJST() {
  return resetTimeForDateJST(currentTimeJST());
}
