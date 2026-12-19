import type { LayoutStudent } from "@/lib/data/layout-students";

const MS_PER_DAY = 86_400_000;

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export type ParsedBirthday = {
  month: number;
  day: number;
};

export type BirthdayStudent = {
  student: LayoutStudent;
  month: number;
  day: number;
  key: string;
};

export function parseBirthday(input: string): ParsedBirthday | null {
  const match = input.trim().match(/^([A-Za-z]+)\s+(\d{1,2})/);

  if (!match) {
    return null;
  }

  const monthName = match[1].toLowerCase();

  const monthIndex = MONTH_NAMES.findIndex(
    (item) => item.toLowerCase() === monthName,
  );

  if (monthIndex < 0) {
    return null;
  }

  const day = Number(match[2]);

  if (!Number.isFinite(day) || day < 1 || day > 31) {
    return null;
  }

  return {
    month: monthIndex + 1,
    day,
  };
}

export function birthdayKey(month: number, day: number) {
  return `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function extractBirthdayStudents(students: LayoutStudent[]) {
  const rows: BirthdayStudent[] = [];

  for (const student of students) {
    const parsed = parseBirthday(student.birthday);

    if (!parsed) {
      if (process.env.NODE_ENV !== "production") {
        console.warn(`[birthdays] unparseable birthday: ${student.birthday}`);
      }

      continue;
    }

    rows.push({
      student,
      month: parsed.month,
      day: parsed.day,
      key: birthdayKey(parsed.month, parsed.day),
    });
  }

  return rows;
}

export function groupStudentsByDate(students: BirthdayStudent[]) {
  const map = new Map<string, BirthdayStudent[]>();

  for (const row of students) {
    const current = map.get(row.key) ?? [];

    current.push(row);
    map.set(row.key, current);
  }

  return map;
}

function isLeapYear(year: number) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function resolveBirthdayDate(year: number, month: number, day: number) {
  if (month === 2 && day === 29 && !isLeapYear(year)) {
    return null;
  }

  const date = new Date(year, month - 1, day);

  if (date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }

  return date;
}

export function daysUntilNextBirthday(month: number, day: number, now: Date) {
  const nowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  let year = nowStart.getFullYear();
  let target = resolveBirthdayDate(year, month, day);

  while (!target || target < nowStart) {
    year += 1;
    target = resolveBirthdayDate(year, month, day);
  }

  return Math.round((target.getTime() - nowStart.getTime()) / MS_PER_DAY);
}
