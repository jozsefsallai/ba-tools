"use client";

import { useTranslations } from "next-intl";

type RelativeDayProps = {
  daysAway: number;
  className?: string;
};

export function RelativeDay({ daysAway, className }: RelativeDayProps) {
  const t = useTranslations();

  if (daysAway === 0) {
    return (
      <span className={className}>{t("tools.birthdays.upcoming.today")}</span>
    );
  }

  if (daysAway === 1) {
    return (
      <span className={className}>
        {t("tools.birthdays.upcoming.tomorrow")}
      </span>
    );
  }

  return (
    <span className={className}>
      {t("tools.birthdays.upcoming.inDays", {
        count: daysAway,
      })}
    </span>
  );
}
