"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import birthdayHat from "@/app/[locale]/birthdays/_assets/Icon_Momotalk_BirthdayHat.png";
import type { BirthdayGiftPreference } from "@/app/[locale]/birthdays/_components/birthdays-view";
import { FavoriteGifts } from "@/app/[locale]/birthdays/_components/favorite-gifts";
import { RelativeDay } from "@/app/[locale]/birthdays/_components/relative-day";
import {
  type BirthdayDate,
  formatMonthDay,
} from "@/app/[locale]/birthdays/_lib/birthday-dates";
import { PlateLabel } from "@/components/common/plate-label";
import { Link } from "@/i18n/navigation";
import type { BirthdayStudent } from "@/lib/birthdays";
import { buildStudentPortraitUrl } from "@/lib/url";
import { cn } from "@/lib/utils";

type BirthdayHeroProps = {
  date: BirthdayDate;
  favoriteGiftsByStudentId: Record<string, BirthdayGiftPreference[]>;
  className?: string;
};

type HeroStudentProps = {
  row: BirthdayStudent;
  isToday: boolean;
  gifts: BirthdayGiftPreference[];
};

type SpotlightStudentProps = HeroStudentProps & {
  heading: ReactNode;
};

function HeroStudent({ row, isToday, gifts }: HeroStudentProps) {
  const href = `/students/${row.student.id}`;

  return (
    <li className="flex items-center gap-4 rounded-lg border bg-background/80 p-3 backdrop-blur-sm">
      <Link href={href} aria-hidden tabIndex={-1} className="relative shrink-0">
        <img
          src={buildStudentPortraitUrl(row.student)}
          alt=""
          className="size-20 rounded-full border-4 border-white object-cover shadow-md dark:border-white/80"
        />

        {isToday && (
          <img
            src={birthdayHat.src}
            alt=""
            aria-hidden
            className="pointer-events-none absolute -top-5 -right-1 w-8 rotate-[28deg]"
          />
        )}
      </Link>

      <div className="flex min-w-0 flex-col gap-1.5">
        <Link
          href={href}
          className="truncate text-lg font-bold leading-tight hover:underline"
        >
          {row.student.name}
        </Link>

        <FavoriteGifts gifts={gifts} limit={5} size="lg" />
      </div>
    </li>
  );
}

function SpotlightStudent({
  row,
  isToday,
  gifts,
  heading,
}: SpotlightStudentProps) {
  const t = useTranslations();

  const href = `/students/${row.student.id}`;

  return (
    <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-center sm:gap-8 sm:text-left">
      <Link
        href={href}
        aria-hidden
        tabIndex={-1}
        className="relative shrink-0 sm:ml-2"
      >
        <img
          src={buildStudentPortraitUrl(row.student)}
          alt=""
          className="size-32 rounded-full border-4 border-white object-cover shadow-lg sm:size-36 dark:border-white/80"
        />

        {isToday && (
          <img
            src={birthdayHat.src}
            alt=""
            aria-hidden
            className="pointer-events-none absolute -top-7 right-0 w-12 rotate-[28deg]"
          />
        )}
      </Link>

      <div className="flex min-w-0 flex-col items-center gap-3 sm:items-start">
        {heading}

        <Link
          href={href}
          className="text-3xl font-bold leading-tight hover:underline"
        >
          {row.student.name}
        </Link>

        {gifts.length > 0 && (
          <div className="flex flex-col items-center gap-2 sm:items-start">
            <span className="text-xs font-medium text-muted-foreground uppercase">
              {t("tools.birthdays.today.favoriteGifts")}
            </span>

            <FavoriteGifts
              gifts={gifts}
              limit={6}
              size="lg"
              className="justify-center sm:justify-start"
            />
          </div>
        )}
      </div>
    </div>
  );
}

export function BirthdayHero({
  date,
  favoriteGiftsByStudentId,
  className,
}: BirthdayHeroProps) {
  const t = useTranslations();

  const locale = useLocale();

  const isToday = date.daysAway === 0;
  const hasSeveral = date.rows.length > 1;

  const heading = (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 sm:justify-start">
      <PlateLabel className={cn(isToday && "bg-pink-500")}>
        {isToday
          ? t("tools.birthdays.today.title")
          : t("tools.birthdays.today.next")}
      </PlateLabel>

      <span className="font-semibold">
        {formatMonthDay(locale, date.month, date.day)}
      </span>

      {isToday && (
        <span className="font-semibold text-pink-600 dark:text-pink-300">
          {t("tools.birthdays.today.celebrating")}
        </span>
      )}

      {!isToday && (
        <RelativeDay
          daysAway={date.daysAway}
          className="font-semibold text-pink-600 dark:text-pink-300"
        />
      )}
    </div>
  );

  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-xl border bg-card",
        isToday && "border-pink-300 dark:border-pink-900/70",
        className,
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute -top-24 -left-24 size-96 rounded-full blur-3xl",
          isToday
            ? "bg-pink-400/20 dark:bg-pink-500/15"
            : "bg-sky-400/15 dark:bg-sky-500/10",
        )}
      />

      <div className="relative flex h-full flex-col justify-center gap-4 p-5 sm:p-6">
        {hasSeveral && (
          <>
            {heading}

            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
              {date.rows.map((row) => (
                <HeroStudent
                  key={row.student.id}
                  row={row}
                  isToday={isToday}
                  gifts={favoriteGiftsByStudentId[row.student.id] ?? []}
                />
              ))}
            </ul>
          </>
        )}

        {!hasSeveral && (
          <SpotlightStudent
            row={date.rows[0]}
            isToday={isToday}
            gifts={favoriteGiftsByStudentId[date.rows[0].student.id] ?? []}
            heading={heading}
          />
        )}
      </div>
    </section>
  );
}
