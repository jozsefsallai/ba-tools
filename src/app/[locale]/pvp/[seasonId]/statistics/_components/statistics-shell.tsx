"use client";

import { ChevronLeftIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { usePVPSeasonQuery } from "@/app/[locale]/pvp/_components/pvp-season-provider";
import {
  DATE_RANGES,
  StatisticsProvider,
  useStatistics,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_components/statistics-provider";
import { useSeasonMatches } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-season-matches";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";
import { ChoiceToggle } from "@/components/common/choice-toggle";
import { EmptyState } from "@/components/common/empty-state";
import { LinkTabs } from "@/components/common/link-tabs";
import { MessageBox } from "@/components/common/message-box";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Link, usePathname } from "@/i18n/navigation";
import type { Id } from "~convex/dataModel";

const TABS = [
  {
    key: "overview",
    path: "",
  },
  {
    key: "attack",
    path: "/attack",
  },
  {
    key: "hiddenTeams",
    path: "/hidden-teams",
  },
  {
    key: "defense",
    path: "/defense",
  },
  {
    key: "students",
    path: "/students",
  },
  {
    key: "opponents",
    path: "/opponents",
  },
] as const;

type StatisticsShellProps = {
  seasonId: Id<"pvpSeason">;
  children: ReactNode;
};

function StatisticsSummary() {
  const t = useTranslations();

  const { matches } = useStatistics();

  const format = useStatsFormat();

  return t("tools.pvp.statistics.summary", {
    count: matches.length,
    start: format.fullDay(matches[0].date),
    end: format.fullDay(matches[matches.length - 1].date),
  });
}

function DateRangePicker() {
  const t = useTranslations();

  const { range, setRange } = useStatistics();

  return (
    <ChoiceToggle
      label={t("tools.pvp.statistics.range.label")}
      value={range}
      onChange={setRange}
      options={DATE_RANGES.map((value) => ({
        value,
        label: t(`tools.pvp.statistics.range.${value}`),
      }))}
    />
  );
}

export function StatisticsShell({ seasonId, children }: StatisticsShellProps) {
  const t = useTranslations();

  const pathname = usePathname();

  const seasonQuery = usePVPSeasonQuery();

  const { matches, failed, retry } = useSeasonMatches(seasonId);

  const season = seasonQuery.data;

  if (seasonQuery.status === "error") {
    return (
      <MessageBox className="border-destructive bg-destructive/10 text-xl text-foreground">
        {t("tools.pvp.season.failedToLoad")}
      </MessageBox>
    );
  }

  if (failed) {
    return (
      <EmptyState
        title={t("tools.pvp.statistics.failed")}
        action={
          <Button variant="outline" onClick={retry}>
            {t("tools.pvp.statistics.retry")}
          </Button>
        }
      />
    );
  }

  if (!season || !matches) {
    return <MessageBox>{t("tools.pvp.statistics.loading")}</MessageBox>;
  }

  if (matches.length === 0) {
    return (
      <EmptyState
        title={t("tools.pvp.statistics.emptySeason.title")}
        description={t("tools.pvp.statistics.emptySeason.description")}
        action={
          <Button asChild>
            <Link href={`/pvp/${seasonId}/match/new`}>
              {t("tools.pvp.season.recordNewMatch")}
            </Link>
          </Button>
        }
      />
    );
  }

  const basePath = `/pvp/${seasonId}/statistics`;

  return (
    <TooltipProvider>
      <StatisticsProvider season={season} matches={matches}>
        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex flex-col gap-2">
            <Button
              variant="ghost"
              size="sm"
              asChild
              className="-ml-2 self-start text-muted-foreground"
            >
              <Link href={`/pvp/${seasonId}`}>
                <ChevronLeftIcon />

                {t("common.backTo", {
                  destination: season.name,
                })}
              </Link>
            </Button>

            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              <div>
                <h1 className="text-xl font-bold">
                  {t("tools.pvp.statistics.title")}
                </h1>

                <p className="text-sm text-muted-foreground">
                  <StatisticsSummary />
                </p>
              </div>

              <DateRangePicker />
            </div>
          </div>

          <div className="overflow-x-auto overflow-y-hidden whitespace-nowrap">
            <LinkTabs
              tabs={TABS.map(({ key, path }) => ({
                href: `${basePath}${path}`,
                label: t(`tools.pvp.statistics.tabs.${key}`),
                active: pathname === `${basePath}${path}`,
              }))}
            />
          </div>

          {children}
        </div>
      </StatisticsProvider>
    </TooltipProvider>
  );
}
