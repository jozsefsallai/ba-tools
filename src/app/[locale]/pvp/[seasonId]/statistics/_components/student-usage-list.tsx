import { ChevronDownIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { StudentLabel } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/breakdown";
import { WinRate } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/record-gauge";
import { StudentDetails } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/student-details";
import { StudentPositions } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/student-positions";
import { ROLE_COLORS } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/colors";
import {
  battleCount,
  type RecordSort,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import {
  type StudentUsage,
  USAGE_SCOPES,
  type UsageRole,
  type UsageScope,
  type UsageStats,
  usageInRole,
  usageRate,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/students";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";
import { useStudents } from "@/hooks/use-students";
import { cn } from "@/lib/utils";

const ROW_CLASS_NAME =
  "grid grid-cols-[minmax(0,1fr)_2.75rem_3.25rem_1rem] items-center gap-3 @lg:grid-cols-[minmax(0,1fr)_minmax(4rem,8rem)_3.25rem_1rem] @4xl:gap-4";

const SORTED_CLASS_NAME = "font-semibold text-foreground";

const COLUMN_CLASS_NAMES = {
  Main: "@4xl:grid-cols-[minmax(0,1.2fr)_minmax(8rem,1fr)_3rem_4rem_4.5rem_5.5rem_5.5rem_1rem]",
  Support:
    "@4xl:grid-cols-[minmax(0,1.2fr)_minmax(8rem,1fr)_3rem_4rem_5.5rem_5.5rem_1rem]",
};

type StudentUsageListProps = {
  students: StudentUsage[];
  combatClass: keyof typeof COLUMN_CLASS_NAMES;
  stats: Record<UsageScope, UsageStats>;
  scope: UsageScope;
  battleRole: UsageRole;
  sort: RecordSort;
  topRate: number;
};

type StudentRowProps = Omit<StudentUsageListProps, "students" | "sort"> & {
  usage: StudentUsage;
};

function StudentRow({
  usage,
  combatClass,
  stats,
  scope,
  battleRole,
  topRate,
}: StudentRowProps) {
  const t = useTranslations();

  const { studentMap } = useStudents();

  const [open, setOpen] = useState(false);

  const format = useStatsFormat();

  const { record, slots } = usageInRole(usage, battleRole);
  const rate = usageRate(stats[scope], usage.studentId, battleRole) ?? 0;

  const comparisons = USAGE_SCOPES.filter((other) => other !== scope).map(
    (other) => ({
      scope: other,
      rate: usageRate(stats[other], usage.studentId, battleRole),
    }),
  );

  return (
    <li className="border-b last:border-b-0">
      <div
        className={cn(
          ROW_CLASS_NAME,
          COLUMN_CLASS_NAMES[combatClass],
          "relative py-2 text-sm",
        )}
      >
        <span className="min-w-0 pl-1">
          <StudentLabel studentId={usage.studentId} />
        </span>

        <span className="flex items-center gap-3">
          <span className="h-2 flex-1 -skew-x-12 overflow-hidden rounded-[2px] bg-muted hidden @lg:block">
            <span
              className="block h-full"
              style={{
                width: `${(rate / topRate) * 100}%`,
                backgroundColor: ROLE_COLORS[battleRole],
              }}
            />
          </span>

          <span className="w-10 text-right font-semibold tabular-nums flex-1 @lg:flex-none">
            {format.percent(rate)}
          </span>
        </span>

        <span className="text-right text-muted-foreground tabular-nums hidden @4xl:block">
          {format.number(battleCount(record))}
        </span>

        <WinRate record={record} className="text-right" />

        {combatClass === "Main" && (
          <span className="hidden justify-center @4xl:flex">
            <StudentPositions
              slots={slots}
              battleRole={battleRole}
              className="relative z-10"
            />
          </span>
        )}

        {comparisons.map((comparison) => (
          <span
            key={comparison.scope}
            className="text-right text-muted-foreground tabular-nums hidden @4xl:block"
          >
            {format.percent(comparison.rate)}
          </span>
        ))}

        <button
          type="button"
          aria-expanded={open}
          aria-label={t("tools.pvp.statistics.students.details", {
            name: studentMap[usage.studentId]?.name ?? usage.studentId,
          })}
          className="text-muted-foreground after:absolute after:inset-0"
          onClick={() => setOpen((current) => !current)}
        >
          <ChevronDownIcon
            className={cn("size-4 transition-transform", open && "rotate-180")}
          />
        </button>
      </div>

      {open && (
        <StudentDetails
          usage={usage}
          scope={scope}
          battleRole={battleRole}
          comparisons={comparisons}
        />
      )}
    </li>
  );
}

export function StudentUsageList({
  students,
  combatClass,
  scope,
  sort,
  ...props
}: StudentUsageListProps) {
  const t = useTranslations();

  return (
    <div className="@container">
      <div
        className={cn(
          ROW_CLASS_NAME,
          COLUMN_CLASS_NAMES[combatClass],
          "items-end border-b pb-2 text-xs text-muted-foreground",
        )}
      >
        <span className="pl-1">
          {t("tools.pvp.statistics.students.columns.student")}
        </span>

        <span
          className={cn("text-right", sort === "battles" && SORTED_CLASS_NAME)}
        >
          {t("tools.pvp.statistics.students.columns.usage")}
        </span>

        <span className="text-right hidden @4xl:block">
          {t("tools.pvp.statistics.students.columns.teams")}
        </span>

        <span
          className={cn("text-right", sort !== "battles" && SORTED_CLASS_NAME)}
        >
          {t("tools.pvp.statistics.students.columns.winRate")}
        </span>

        {combatClass === "Main" && (
          <span className="text-center hidden @4xl:block">
            {t("tools.pvp.statistics.students.columns.positions")}
          </span>
        )}

        {USAGE_SCOPES.filter((other) => other !== scope).map((other) => (
          <span key={other} className="text-right hidden @4xl:block">
            {t(`tools.pvp.statistics.students.usedBy.${other}`)}
          </span>
        ))}
      </div>

      <ul className="border-b">
        {students.map((usage) => (
          <StudentRow
            key={usage.studentId}
            usage={usage}
            combatClass={combatClass}
            scope={scope}
            {...props}
          />
        ))}
      </ul>
    </div>
  );
}
