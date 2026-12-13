"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { SparkExpectation } from "@/app/[locale]/recruitment-tracker/_components/spark-comparison";
import type { SessionWithStats } from "@/app/[locale]/recruitment-tracker/_components/types";
import { Readout } from "@/components/common/readout";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  type AccountAggregates,
  type AggregateBucket,
  applySessionToAggregates,
  calculateRecruitmentStats,
  emptyAccountAggregates,
  emptyAggregateBucket,
  expectWithSparkSystem,
  HARD_PITY,
  SOFT_PITY,
} from "@/lib/recruitment";

const FILTERS = [
  "all",
  "permanent",
  "limited",
  "fest",
] as const;

const PITY_COLORS = {
  beforeSoftPity: "#22c55e",
  softWin: "#a3e635",
  afterSoftPity: "#f59e0b",
  hardPity: "#ef4444",
} as const;

/** Each pity result with the bucket field that counts it, in the order they are drawn. */
const PITY_RESULTS = [
  {
    classification: "beforeSoftPity",
    counter: "naturalPickups",
  },
  {
    classification: "softWin",
    counter: "softWinPickups",
  },
  {
    classification: "afterSoftPity",
    counter: "softLossPickups",
  },
  {
    classification: "hardPity",
    counter: "hardPityPickups",
  },
] as const;

/** Bins of ten charges, with the soft and hard pity charges in bins of their own. */
const CHARGE_BINS: ChargeBin[] = Array.from(
  {
    length: HARD_PITY / 10,
  },
  (_, index) => ({
    from: index * 10 + 1,
    to: index * 10 + 10,
  }),
).flatMap((bin) =>
  bin.to === SOFT_PITY || bin.to === HARD_PITY
    ? [
        {
          from: bin.from,
          to: bin.to - 1,
        },
        {
          from: bin.to,
          to: bin.to,
        },
      ]
    : [
        bin,
      ],
);

type Filter = (typeof FILTERS)[number];

type ChargeBin = {
  from: number;
  to: number;
};

type AccountAnalyticsProps = {
  sessions: SessionWithStats[];
  aggregates?: AccountAggregates;
};

type AccountSparkComparisonProps = {
  sessions: SessionWithStats[];
};

type BucketProps = {
  bucket: AggregateBucket;
};

type ChartCardProps = {
  title: string;
  children: ReactNode;
};

function mergeBuckets(...buckets: AggregateBucket[]): AggregateBucket {
  const result = emptyAggregateBucket();

  for (const bucket of buckets) {
    for (const key of Object.keys(result) as (keyof AggregateBucket)[]) {
      if (key === "pickupChargeHistogram") {
        result[key] = result[key].map(
          (count, charge) => count + bucket[key][charge],
        );
      } else {
        // Aggregates stored before free pulls were tracked lack them.
        result[key] = (result[key] ?? 0) + (bucket[key] ?? 0);
      }
    }
  }

  return result;
}

function bucketForFilter(
  { permanent, limited, fest }: AccountAggregates,
  filter: Filter,
): AggregateBucket {
  switch (filter) {
    case "permanent":
      return permanent;
    case "fest":
      return fest;
    case "limited":
      return mergeBuckets(limited, fest);
    default:
      return mergeBuckets(permanent, limited, fest);
  }
}

function regularBucketForFilter(
  { permanent, limited }: AccountAggregates,
  filter: Filter,
): AggregateBucket {
  if (filter === "permanent") {
    return permanent;
  }

  if (filter === "fest") {
    return emptyAggregateBucket();
  }

  return mergeBuckets(permanent, limited);
}

/** Aggregates worked out from the sessions, for accounts saved before they were stored. */
function aggregateSessions(sessions: SessionWithStats[]): AccountAggregates {
  return sessions.reduce(
    (aggregates, session) =>
      applySessionToAggregates(
        aggregates,
        session,
        calculateRecruitmentStats(session),
        1,
      ),
    emptyAccountAggregates(),
  );
}

function rate(numerator: number, denominator: number, empty: string) {
  return denominator === 0
    ? empty
    : `${((numerator / denominator) * 100).toFixed(2)}%`;
}

function average(numerator: number, denominator: number, empty: string) {
  return denominator === 0 ? empty : (numerator / denominator).toFixed(2);
}

export function AccountAnalytics({
  sessions,
  aggregates,
}: AccountAnalyticsProps) {
  const t = useTranslations();

  const empty = t("common.notAvailable");

  const [filter, setFilter] = useState<Filter>("all");

  const source = useMemo(
    () => aggregates ?? aggregateSessions(sessions),
    [
      aggregates,
      sessions,
    ],
  );

  const bucket = bucketForFilter(source, filter);

  // Fest banners double the 3★ rate, so their rate is shown apart from the rest.
  const regular = regularBucketForFilter(source, filter);
  const fest = filter === "permanent" ? emptyAggregateBucket() : source.fest;

  return (
    <section className="grid w-full gap-4">
      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        value={filter}
        onValueChange={(value) => {
          if (value) {
            setFilter(value as Filter);
          }
        }}
      >
        {FILTERS.map((value) => (
          <ToggleGroupItem className="flex-none px-3" key={value} value={value}>
            {t(`tools.recruitment.filters.${value}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <Readout
        className="gap-x-10 border-t sm:columns-2"
        items={[
          {
            label: t("tools.recruitment.regularThreeStarRate"),
            value: rate(regular.totalThreeStars, regular.totalPulls, empty),
          },
          {
            label: t("tools.recruitment.festThreeStarRate"),
            value: rate(fest.totalThreeStars, fest.totalPulls, empty),
          },
          {
            label: t("tools.recruitment.accountPURate"),
            value: rate(bucket.totalPickups, bucket.totalPulls, empty),
          },
          {
            label: t("tools.recruitment.averagePullsPerPU"),
            value: average(bucket.totalPulls, bucket.totalPickups, empty),
          },
          {
            label: t("tools.recruitment.totalRebatePulls"),
            value: bucket.rebatePulls,
          },
          {
            label: t("tools.recruitment.totalFreePulls"),
            value: bucket.freePulls ?? 0,
          },
          {
            label: t("tools.recruitment.pyroxenesSaved"),
            value: bucket.pyroxenesSaved.toLocaleString(),
          },
          {
            label: t("tools.recruitment.softPityRecord"),
            value: `${bucket.softPityWins}/${bucket.softPityLosses}`,
          },
          {
            label: t("tools.recruitment.softPityWinRate"),
            value: rate(
              bucket.softPityWins,
              bucket.softPityWins + bucket.softPityLosses,
              empty,
            ),
          },
          {
            label: t("tools.recruitment.hardPityCount"),
            value: bucket.hardPities,
          },
          {
            label: t("tools.recruitment.hardPityPUPercent"),
            value: rate(bucket.hardPityPickups, bucket.totalPickups, empty),
          },
        ]}
      />

      <div className="grid w-full items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="grid gap-4">
          <PitySummary bucket={bucket} />
          <AccountSparkComparison sessions={sessions} />
        </div>

        <PickupDistributionChart bucket={bucket} />
      </div>
    </section>
  );
}

function AccountSparkComparison({ sessions }: AccountSparkComparisonProps) {
  const expectation = useMemo(() => {
    try {
      return expectWithSparkSystem(
        sessions.map((session) => ({
          session,
          pulls: session.stats.paidPulls + (session.stats.freePulls ?? 0),
        })),
      );
    } catch {
      return null;
    }
  }, [
    sessions,
  ]);

  if (!expectation) {
    return null;
  }

  return (
    <div className="rounded-md border p-4">
      <SparkExpectation expectation={expectation} />
    </div>
  );
}

function PitySummary({ bucket }: BucketProps) {
  const t = useTranslations();

  const results = PITY_RESULTS.map(({ classification, counter }) => ({
    classification,
    count: bucket[counter],
    color: PITY_COLORS[classification],
  }));

  const total = results.reduce((sum, result) => sum + result.count, 0);

  return (
    <ChartCard title={t("tools.recruitment.pitySummary")}>
      {total === 0 ? (
        <div className="flex h-24 items-center justify-center text-sm text-muted-foreground">
          {t("tools.recruitment.noAnalyticsData")}
        </div>
      ) : (
        <div className="grid gap-4">
          <div className="flex h-6 overflow-hidden bg-muted">
            {results.map(
              (result) =>
                result.count > 0 && (
                  <div
                    key={result.classification}
                    style={{
                      width: `${(result.count / total) * 100}%`,
                      backgroundColor: result.color,
                    }}
                  />
                ),
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 text-sm">
            {results.map((result) => (
              <div
                className="flex items-center gap-2"
                key={result.classification}
              >
                <span
                  className="size-2.5"
                  style={{
                    backgroundColor: result.color,
                  }}
                />

                <span>
                  {t(
                    `tools.recruitment.classifications.${result.classification}`,
                  )}
                  : {result.count}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </ChartCard>
  );
}

function binColor({ from, to }: ChargeBin) {
  if (to < SOFT_PITY) {
    return PITY_COLORS.beforeSoftPity;
  }

  if (from === SOFT_PITY) {
    return PITY_COLORS.softWin;
  }

  if (to < HARD_PITY) {
    return PITY_COLORS.afterSoftPity;
  }

  return PITY_COLORS.hardPity;
}

function PickupDistributionChart({ bucket }: BucketProps) {
  const t = useTranslations();

  const bins = CHARGE_BINS.map((bin) => ({
    ...bin,
    range: bin.from === bin.to ? `${bin.to}` : `${bin.from}-${bin.to}`,
    count: bucket.pickupChargeHistogram
      .slice(bin.from, bin.to + 1)
      .reduce((sum, count) => sum + count, 0),
  }));

  return (
    <ChartCard title={t("tools.recruitment.pickupDistribution")}>
      <ChartContainer
        className="aspect-auto h-72 w-full"
        config={{
          count: {
            label: t("tools.recruitment.pickups"),
            color: PITY_COLORS.afterSoftPity,
          },
        }}
      >
        <BarChart
          accessibilityLayer
          data={bins}
          margin={{
            left: 8,
            right: 8,
          }}
        >
          <CartesianGrid vertical={false} />

          <XAxis dataKey="to" tickLine={false} axisLine={false} />

          <YAxis allowDecimals={false} tickLine={false} axisLine={false} />

          <ChartTooltip
            content={
              <ChartTooltipContent
                labelFormatter={(_value, payload) =>
                  payload?.[0]?.payload?.range ?? ""
                }
              />
            }
          />

          <Bar dataKey="count" radius={2}>
            {bins.map((bin) => (
              <Cell fill={binColor(bin)} key={bin.to} />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
    </ChartCard>
  );
}

function ChartCard({ title, children }: ChartCardProps) {
  return (
    <div className="rounded-md border p-4">
      <h3 className="mb-3 font-semibold">{title}</h3>
      {children}
    </div>
  );
}
