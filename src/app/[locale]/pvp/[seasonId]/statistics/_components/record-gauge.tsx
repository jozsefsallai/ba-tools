import { useTranslations } from "next-intl";
import { ROLE_COLORS } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/colors";
import {
  type BattleRecord,
  battleCount,
  RELIABLE_BATTLES,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import type { UsageRole } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/students";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";
import { cn } from "@/lib/utils";

type RecordGaugeProps = {
  record: BattleRecord;
  battleRole: UsageRole;
  className?: string;
};

type RecordTextProps = {
  record: BattleRecord;
  className?: string;
};

export function RecordGauge({
  record,
  battleRole,
  className,
}: RecordGaugeProps) {
  const t = useTranslations();

  return (
    <div
      role="img"
      aria-label={t("tools.pvp.statistics.recordLabel", record)}
      className={cn(
        "flex h-2 -skew-x-12 gap-0.5 overflow-hidden rounded-[2px]",
        battleCount(record) === 0 && "bg-muted",
        className,
      )}
    >
      {record.wins > 0 && (
        <div
          style={{
            flexGrow: record.wins,
            backgroundColor: ROLE_COLORS[battleRole],
          }}
        />
      )}

      {record.losses > 0 && (
        <div
          className="bg-neutral-300 dark:bg-neutral-600"
          style={{
            flexGrow: record.losses,
          }}
        />
      )}
    </div>
  );
}

export function RecordText({ record, className }: RecordTextProps) {
  const t = useTranslations();

  return (
    <span
      className={cn(
        "whitespace-nowrap text-muted-foreground tabular-nums",
        className,
      )}
    >
      {t("tools.pvp.statistics.record", record)}
    </span>
  );
}

export function WinRate({ record, className }: RecordTextProps) {
  const format = useStatsFormat();

  return (
    <span
      className={cn(
        "font-semibold tabular-nums",
        battleCount(record) < RELIABLE_BATTLES && "text-muted-foreground",
        className,
      )}
    >
      {format.rate(record)}
    </span>
  );
}
