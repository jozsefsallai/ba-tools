import { useTranslations } from "next-intl";
import {
  TypeLabel,
  type TypeLabelProps,
  typeColorClass,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_components/type-label";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";
import { cn } from "@/lib/utils";

export type TypeShare = {
  type: TypeLabelProps;
  count: number;
};

type TypeSharesProps = {
  title: string;
  shares: TypeShare[];
};

export function TypeShares({ title, shares }: TypeSharesProps) {
  const t = useTranslations();

  const format = useStatsFormat();

  const total = shares.reduce((sum, { count }) => sum + count, 0);
  const sorted = shares.toSorted((a, b) => b.count - a.count);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <h3 className="text-sm font-medium">{title}</h3>

      {total === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("tools.pvp.statistics.noData")}
        </p>
      ) : (
        <>
          <div
            aria-hidden="true"
            className="flex h-4 -skew-x-12 gap-0.5 overflow-hidden rounded-[2px]"
          >
            {sorted.map(({ type, count }) => (
              <div
                key={type.type}
                className={cn(typeColorClass(type))}
                style={{
                  flexGrow: count,
                }}
              />
            ))}
          </div>

          <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
            {sorted.map(({ type, count }) => (
              <li key={type.type} className="flex items-center gap-2">
                <TypeLabel {...type} />

                <span className="text-muted-foreground tabular-nums">
                  {format.percent(count / total)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
