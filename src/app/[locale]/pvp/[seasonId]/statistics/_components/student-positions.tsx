import { useTranslations } from "next-intl";
import { ROLE_COLORS } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/colors";
import type { UsageRole } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/students";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";
import { Hint } from "@/components/common/hint";
import { cn } from "@/lib/utils";

type StudentPositionsProps = {
  slots: number[];
  battleRole: UsageRole;
  className?: string;
};

export function StudentPositions({
  slots,
  battleRole,
  className,
}: StudentPositionsProps) {
  const t = useTranslations();

  const format = useStatsFormat();

  const total = slots.reduce((sum, count) => sum + count, 0);

  if (total === 0) {
    return null;
  }

  const label = format.list(
    slots.map((count, index) =>
      t("tools.pvp.statistics.students.position", {
        position: index + 1,
        share: format.percent(count / total),
      }),
    ),
  );

  return (
    <Hint label={label}>
      <span
        role="img"
        aria-label={label}
        className={cn("flex h-6 w-16 -skew-x-12 items-end gap-0.5", className)}
      >
        {slots.map((count, index) => (
          <span key={index} className="flex h-full flex-1 items-end bg-muted">
            <span
              className="w-full"
              style={{
                height: `${(count / total) * 100}%`,
                backgroundColor: ROLE_COLORS[battleRole],
              }}
            />
          </span>
        ))}
      </span>
    </Hint>
  );
}
