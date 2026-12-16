import { useFormatter } from "next-intl";
import {
  type BattleRecord,
  winRate,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import { browserTimeZone } from "@/lib/date";

const NO_RATE = "—";

export function useStatsFormat() {
  const formatter = useFormatter();

  // Looked up once, since charts format hundreds of days and it's slow
  const timeZone = browserTimeZone();

  function percent(value: number | null | undefined, digits = 0) {
    return value === null || value === undefined
      ? NO_RATE
      : formatter.number(value, {
          style: "percent",
          maximumFractionDigits: digits,
        });
  }

  return {
    percent,
    rate(record: BattleRecord, digits?: number) {
      return percent(winRate(record), digits);
    },
    number(value: number, digits = 0) {
      return formatter.number(value, {
        maximumFractionDigits: digits,
      });
    },
    list(items: string[]) {
      // The narrow style has no "and" in English
      return formatter.list(items, {
        type: "conjunction",
        style: "narrow",
      });
    },
    day(value: number) {
      return formatter.dateTime(value, {
        month: "short",
        day: "numeric",
        timeZone,
      });
    },
    fullDay(value: number) {
      return formatter.dateTime(value, {
        dateStyle: "medium",
        timeZone,
      });
    },
  };
}
