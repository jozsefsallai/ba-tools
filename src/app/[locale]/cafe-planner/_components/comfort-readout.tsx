"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import {
  useCafeData,
  useCafeName,
} from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { type CafeLayout, layoutComfort } from "@/lib/cafe-planner/layout";
import type { CafeFurnitureSet } from "@/lib/game-data/contract";
import { cn } from "@/lib/utils";

type ComfortReadoutProps = {
  layout: CafeLayout;
};

function nextBonus({ bonuses }: CafeFurnitureSet, count: number) {
  return bonuses.find((bonus) => bonus.count > count);
}

export function ComfortReadout({ layout }: ComfortReadoutProps) {
  const t = useTranslations();

  const format = useFormatter();

  const cafeName = useCafeName();

  const { catalog, index } = useCafeData();

  const { total, limit, sets } = useMemo(
    () => layoutComfort(layout, index, catalog.sets, catalog.comfortLimits),
    [
      layout,
      index,
      catalog,
    ],
  );

  return (
    <Popover>
      <PopoverTrigger className="flex items-baseline gap-1.5 rounded-lg bg-background/90 px-3 py-2 text-sm shadow-sm outline-none hover:bg-background focus-visible:ring-2 focus-visible:ring-ring">
        <span className="text-muted-foreground">
          {t("tools.cafePlanner.comfort.title")}
        </span>

        <span
          className={cn(
            "font-semibold tabular-nums",
            total >= limit && "text-green-600 dark:text-green-400",
          )}
        >
          {format.number(total)}
        </span>

        <span className="text-xs text-muted-foreground tabular-nums max-sm:hidden short:hidden">
          / {format.number(limit)}
        </span>
      </PopoverTrigger>

      <PopoverContent align="start" className="flex w-80 flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          {t("tools.cafePlanner.comfort.description", {
            limit,
          })}
        </p>

        {sets.length > 0 && (
          <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto text-sm">
            {sets.map(({ set, count, comfort }) => {
              const next = nextBonus(set, count);

              return (
                <li key={set.id} className="flex flex-col">
                  <span className="flex justify-between gap-3">
                    <span className="min-w-0 truncate">{cafeName(set)}</span>

                    <span className="shrink-0 font-medium tabular-nums">
                      +{format.number(comfort)}
                    </span>
                  </span>

                  <span className="text-xs text-muted-foreground">
                    {next
                      ? t("tools.cafePlanner.comfort.next", {
                          count,
                          missing: next.count - count,
                          comfort: next.comfort,
                        })
                      : t("tools.cafePlanner.comfort.complete", {
                          count,
                        })}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
