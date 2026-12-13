"use client";

import { CakeIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { PlateLabel } from "@/components/common/plate-label";
import { Link } from "@/i18n/navigation";
import type { BirthdayStudent } from "@/lib/birthdays";
import { buildStudentPortraitUrl } from "@/lib/url";

const SHOWN_AVATARS = 4;
const SHOWN_NAMES = 3;

export type BirthdayCellProps = {
  rows: BirthdayStudent[];
  daysAway: number;
};

export function BirthdayCell({ rows, daysAway }: BirthdayCellProps) {
  const t = useTranslations();

  const locale = useLocale();

  if (rows.length === 0) {
    return null;
  }

  const isToday = daysAway === 0;

  const label = (
    <PlateLabel className={isToday ? "bg-pink-500" : undefined}>
      {isToday
        ? t("static.home.today.birthdayToday")
        : t("static.home.today.nextBirthday", {
            count: daysAway,
          })}
    </PlateLabel>
  );

  const allBirthdaysLink = (
    <Link
      href="/birthdays"
      className="mt-auto inline-flex items-center gap-1.5 self-start text-sm text-muted-foreground hover:text-foreground hover:underline"
    >
      <CakeIcon className="size-4" />
      {t("static.home.today.allBirthdays")}
    </Link>
  );

  if (rows.length === 1) {
    const [row] = rows;

    return (
      <div className="flex h-full flex-col gap-3">
        {label}

        <Link
          href={`/students/${row.student.id}`}
          className="group flex items-center gap-3 self-start"
        >
          <img
            src={buildStudentPortraitUrl(row.student)}
            alt=""
            className="size-14 shrink-0 rounded-full border-2 border-white object-cover shadow-sm dark:border-white/80"
          />

          <span className="text-lg font-bold leading-tight group-hover:underline">
            {row.student.name}
          </span>
        </Link>

        {allBirthdaysLink}
      </div>
    );
  }

  const names = rows.map((row) => row.student.name);

  const shownNames =
    names.length > SHOWN_NAMES
      ? [
          ...names.slice(0, SHOWN_NAMES - 1),
          t("static.home.today.othersCount", {
            count: names.length - (SHOWN_NAMES - 1),
          }),
        ]
      : names;

  const hiddenAvatars = rows.length - SHOWN_AVATARS;

  return (
    <div className="flex h-full flex-col gap-3">
      {label}

      <div className="flex flex-col gap-2">
        <ul className="flex items-center -space-x-3">
          {rows.slice(0, SHOWN_AVATARS).map((row) => (
            <li key={row.student.id}>
              <Link
                href={`/students/${row.student.id}`}
                title={row.student.name}
                className="relative block rounded-full hover:z-10"
              >
                <img
                  src={buildStudentPortraitUrl(row.student)}
                  alt={row.student.name}
                  className="size-12 rounded-full border-2 border-white object-cover shadow-sm dark:border-white/80"
                />
              </Link>
            </li>
          ))}

          {hiddenAvatars > 0 && (
            <li className="font-nexon-football-gothic relative flex size-12 items-center justify-center rounded-full border-2 border-white bg-muted text-sm shadow-sm dark:border-white/80">
              +{hiddenAvatars}
            </li>
          )}
        </ul>

        <p className="font-semibold leading-snug">
          {new Intl.ListFormat(locale, {
            type: "conjunction",
          }).format(shownNames)}
        </p>
      </div>

      {allBirthdaysLink}
    </div>
  );
}
