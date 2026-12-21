// The local date and time in a file name, as screenshot tools write them:
// Steam's "20261219162844_1", Android's "Screenshot_20261219-162844" and
// "Screenshot_2026-12-19-16-28-44", "IMG_20261219_162844", Windows'
// "Screenshot 2026-12-19 162844" and macOS' "Screenshot 2026-12-19 at
// 4.28.44 PM". iOS names screenshots without a time
const NAME_TIME =
  /(20\d{2})[-_.]?(0[1-9]|1[0-2])[-_.]?(0[1-9]|[12]\d|3[01])(?:[-_ T.]|at)*(2[0-3]|[01]?\d)[-_.:h]?([0-5]\d)[-_.:m]?([0-5]\d)(?:[\s\u202f]*([AP]M))?/i;

export type ScreenshotTime = {
  time: number;
  fromName: boolean;
};

function to24Hours(hour: number, meridiem: string) {
  return meridiem === "PM" ? (hour % 12) + 12 : hour % 12;
}

function nameTime(name: string) {
  const match = name.match(NAME_TIME);

  if (!match) {
    return null;
  }

  const [year, month, day, hour, minute, second] = match
    .slice(1, 7)
    .map(Number);

  const meridiem = match[7]?.toUpperCase();

  if (meridiem && (hour < 1 || hour > 12)) {
    return null;
  }

  const hours = meridiem ? to24Hours(hour, meridiem) : hour;
  const date = new Date(year, month - 1, day, hours, minute, second);

  // Rejects days a month doesn't have, which `Date` rolls over
  return date.getDate() === day ? date.getTime() : null;
}

export function screenshotTime(file: File): ScreenshotTime {
  const time = nameTime(file.name);

  if (time === null) {
    return {
      time: file.lastModified,
      fromName: false,
    };
  }

  return {
    time,
    fromName: true,
  };
}
