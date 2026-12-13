"use client";

import { InfoIcon } from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Readout, type ReadoutItem } from "@/components/common/readout";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { Translate } from "@/i18n/types";
import {
  FEST_THREE_STAR_RATE,
  SPARK_COST,
  SPARK_PICKUP_RATE,
  type SparkSystemComparison,
  type SparkSystemExpectation,
  THREE_STAR_RATE,
} from "@/lib/recruitment";
import { cn } from "@/lib/utils";

const ODDS_ROWS = [
  "threeStars",
  "pickups",
  "combined",
] as const;

const SAME_ODDS_MARGIN = 0.005;

const EXPECTATION_ROWS = [
  {
    row: "pickups",
    label: "rowPickups",
    recruited: "pickupCount",
  },
  {
    row: "threeStars",
    label: "rowThreeStars",
    recruited: "threeStarCount",
  },
] as const;

const PU = rate(SPARK_PICKUP_RATE);
const NOT_PU = rate(1 - SPARK_PICKUP_RATE);
const THREE_STAR = rate(THREE_STAR_RATE);
const NOT_THREE_STAR = rate(1 - THREE_STAR_RATE);
const FEST_THREE_STAR = rate(FEST_THREE_STAR_RATE);
const OFF_RATE = rate(THREE_STAR_RATE - SPARK_PICKUP_RATE);

const FORMULAS = {
  needed: String.raw`\begin{aligned}
S &= \left\lfloor \frac{N}{${SPARK_COST}} \right\rfloor \\
a &= \max(0,\ \text{PU} - S) \\
t &= \max(0,\ 3\bigstar - S)
\end{aligned}`,
  pickups: String.raw`P(\text{PU} \ge a) = 1 - \sum_{i=0}^{a-1} \binom{N}{i}\, ${PU}^{\,i}\, ${NOT_PU}^{\,N-i}`,
  threeStars: String.raw`P(3\bigstar \ge t) = 1 - \sum_{i=0}^{t-1} \binom{N}{i}\, ${THREE_STAR}^{\,i}\, ${NOT_THREE_STAR}^{\,N-i}`,
  outcome: String.raw`p(i, j) = \frac{N!}{i!\, j!\, (N-i-j)!}\; ${PU}^{\,i}\; ${OFF_RATE}^{\,j}\; ${NOT_THREE_STAR}^{\,N-i-j}`,
  expectedSpark: String.raw`\begin{aligned}
S &= \sum_{s} \left\lfloor \frac{N_s}{${SPARK_COST}} \right\rfloor \\
E[\text{PU}] &= ${PU}\,N + S \\
E[3\bigstar] &= ${THREE_STAR}\,N_r + ${FEST_THREE_STAR}\,N_f + S
\end{aligned}`,
  expectedCharge: String.raw`E[3\bigstar] = E[\text{PU}] + E[L] + \bigl(n - E[\text{PU}] - E[L]\bigr) \cdot \frac{r - ${PU}}{1 - ${PU}}`,
  combined: String.raw`P(\text{both}) = 1 - P(\text{PU} < a) - \sum_{\substack{i \ge a \\ i+j < t}} p(i, j)`,
};

const OUTCOME_COLORS = {
  same: "text-muted-foreground",
  better: "text-emerald-600 dark:text-emerald-400",
  worse: "text-rose-600 dark:text-rose-400",
} as const;

type OddsOutcome = keyof typeof OUTCOME_COLORS;

type OddsValueProps = {
  spark: number;
  charge: number;
};

export type SparkWithTickets = {
  /** Rebate tickets the session could have used but didn't. */
  unusedTickets: number;
  /** The session's paid pulls with those tickets used. */
  paidPulls: number;
  /** The comparison with those tickets used. */
  comparison: SparkSystemComparison;
};

type SparkComparisonProps = {
  comparison: SparkSystemComparison;
  withTickets?: SparkWithTickets | null;
};

type SparkExpectationProps = {
  expectation: SparkSystemExpectation;
};

type Scope = "session" | "account";

type MethodologyProps = {
  scope: Scope;
  children: ReactNode;
};

type ChargeRulesProps = {
  scope: Scope;
};

const SparkFormula = dynamic(
  () =>
    import("@/app/[locale]/recruitment-tracker/_components/spark-formula").then(
      (module) => module.SparkFormula,
    ),
  {
    ssr: false,
  },
);

function rate(value: number): string {
  return String(Number(value.toFixed(4)));
}

function formatOdds(odds: number): string {
  const percentage = odds * 100;

  if (percentage > 0 && percentage < 0.01) {
    return "<0.01%";
  }

  if (percentage < 100 && percentage > 99.99) {
    return ">99.99%";
  }

  return `${percentage.toFixed(2)}%`;
}

function isWorse(spark: number, charge: number): boolean {
  return (charge - spark) * 100 <= -SAME_ODDS_MARGIN;
}

function oddsColor(odds: number): string {
  if (odds < 1 / 3) {
    return "text-rose-600 dark:text-rose-400";
  }

  if (odds < 2 / 3) {
    return "text-amber-600 dark:text-amber-400";
  }

  return "text-emerald-600 dark:text-emerald-400";
}

/** `difference` is in percentage points. */
function oddsOutcome(difference: number): OddsOutcome {
  if (Math.abs(difference) < SAME_ODDS_MARGIN) {
    return "same";
  }

  return difference > 0 ? "better" : "worse";
}

function betterColor(odds: number, otherOdds: number): string | undefined {
  const outcome = oddsOutcome((odds - otherOdds) * 100);

  return outcome === "same" ? undefined : OUTCOME_COLORS[outcome];
}

function OddsValue({ spark, charge }: OddsValueProps) {
  const t = useTranslations();

  const difference = (charge - spark) * 100;

  const outcome = oddsOutcome(difference);

  return (
    <>
      <span className={oddsColor(spark)}>{formatOdds(spark)}</span>

      <span
        className={cn("block text-xs font-normal", OUTCOME_COLORS[outcome])}
      >
        {t("tools.recruitment.spark.chargeDifference", {
          outcome,
          difference: Math.abs(difference).toFixed(2),
        })}
      </span>
    </>
  );
}

export function SparkComparison({
  comparison,
  withTickets,
}: SparkComparisonProps) {
  const t = useTranslations();

  const worseRows = ODDS_ROWS.filter((row) =>
    isWorse(comparison.sparkOdds[row], comparison.chargeOdds[row]),
  );

  const ticketRows = withTickets
    ? worseRows.filter(
        (row) =>
          !isWorse(
            withTickets.comparison.sparkOdds[row],
            withTickets.comparison.chargeOdds[row],
          ),
      )
    : [];

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">
          {t("tools.recruitment.spark.title")}
        </h3>

        <Methodology scope="session">
          <SessionMethodology comparison={comparison} />
        </Methodology>
      </div>

      <p className="text-xs text-muted-foreground">
        {t("tools.recruitment.spark.intro", {
          count: comparison.pulls,
        })}
      </p>

      <Readout
        items={ODDS_ROWS.map((row) => ({
          label: t(`tools.recruitment.spark.${row}`, {
            count:
              row === "threeStars"
                ? comparison.threeStarCount
                : comparison.pickupCount,
          }),
          value: (
            <OddsValue
              spark={comparison.sparkOdds[row]}
              charge={comparison.chargeOdds[row]}
            />
          ),
        }))}
      />

      {withTickets && ticketRows.length > 0 && (
        <p className="mt-1 flex gap-2 rounded-md border border-sky-500/40 bg-sky-500/10 p-2.5 text-xs text-sky-700 dark:text-sky-300">
          <InfoIcon className="mt-px size-3.5 shrink-0" />

          <span>
            {t("tools.recruitment.spark.unusedTicketsWarning", {
              tickets: withTickets.unusedTickets,
              paidPulls: withTickets.paidPulls,
              scope: ticketRows.length === worseRows.length ? "all" : "partly",
            })}
          </span>
        </p>
      )}
    </div>
  );
}

function formatAverage(count: number): string {
  return count.toFixed(1);
}

export function SparkExpectation({ expectation }: SparkExpectationProps) {
  const t = useTranslations();

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold">
          {t("tools.recruitment.spark.accountTitle")}
        </h3>

        <Methodology scope="account">
          <AccountMethodology expectation={expectation} />
        </Methodology>
      </div>

      <p className="text-xs text-muted-foreground">
        {t("tools.recruitment.spark.accountIntro", {
          count: expectation.pulls,
          sessions: expectation.sessionCount,
        })}
      </p>

      <table className="mt-2 w-full text-sm tabular-nums">
        <thead>
          <tr className="border-b text-xs text-muted-foreground">
            <th />

            <th className="pb-1.5 text-right font-normal">
              {t("tools.recruitment.spark.recruited")}
            </th>

            <th className="pb-1.5 text-right font-normal">
              {t("tools.recruitment.spark.sparkAverage")}
            </th>

            <th className="pb-1.5 text-right font-normal">
              {t("tools.recruitment.spark.chargeAverage")}
            </th>
          </tr>
        </thead>

        <tbody>
          {EXPECTATION_ROWS.map(({ row, label, recruited }) => {
            const spark = expectation.sparkExpected[row];
            const charge = expectation.chargeExpected[row];

            return (
              <tr className="border-b last:border-b-0" key={row}>
                <th className="py-1.5 text-left font-normal text-muted-foreground">
                  {t(`tools.recruitment.spark.${label}`)}
                </th>

                <td className="py-1.5 text-right font-medium">
                  {expectation[recruited]}
                </td>

                <td
                  className={cn(
                    "py-1.5 text-right font-medium",
                    betterColor(spark, charge),
                  )}
                >
                  {formatAverage(spark)}
                </td>

                <td
                  className={cn(
                    "py-1.5 text-right font-medium",
                    betterColor(charge, spark),
                  )}
                >
                  {formatAverage(charge)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Methodology({ scope, children }: MethodologyProps) {
  const t = useTranslations();

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={t("tools.recruitment.spark.methodology")}
        >
          <InfoIcon />
        </Button>
      </DialogTrigger>

      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("tools.recruitment.spark.methodology")}</DialogTitle>

          <DialogDescription>
            {t("tools.recruitment.spark.methodologyDescription", {
              scope,
            })}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5 text-sm">
          <section className="flex flex-col gap-2">
            <h4 className="font-semibold">
              {t("tools.recruitment.spark.assumptions")}
            </h4>

            <ul className="flex list-disc flex-col gap-1 pl-5">
              <li>{t("tools.recruitment.spark.assumptionPaidPulls")}</li>
              <li>{t("tools.recruitment.spark.assumptionPickupRate")}</li>
              <li>{t("tools.recruitment.spark.assumptionThreeStarRate")}</li>
              <li>{t("tools.recruitment.spark.assumptionPoints")}</li>
              <li>{t("tools.recruitment.spark.assumptionSpark")}</li>
            </ul>

            <p className="text-muted-foreground">
              {t("tools.recruitment.spark.caveat")}
            </p>
          </section>

          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ChargeRules({ scope }: ChargeRulesProps) {
  const t = useTranslations();

  return (
    <>
      <p>
        {t("tools.recruitment.spark.chargeIntro", {
          scope,
        })}
      </p>

      <ul className="flex list-disc flex-col gap-1 pl-5">
        <li>
          {t("tools.recruitment.spark.chargePulls", {
            scope,
          })}
        </li>

        <li>{t("tools.recruitment.spark.chargeRates")}</li>
        <li>{t("tools.recruitment.spark.chargeSoftPity")}</li>
        <li>{t("tools.recruitment.spark.chargeHardPity")}</li>
        <li>{t("tools.recruitment.spark.chargeReset")}</li>
      </ul>
    </>
  );
}

function pullValues(
  t: Translate,
  expectation: SparkSystemExpectation,
): ReadoutItem[] {
  return [
    {
      label: t("tools.recruitment.spark.valuePaidPulls"),
      value: expectation.pulls,
    },
    ...(expectation.ratePulls.fest > 0
      ? [
          {
            label: t("tools.recruitment.spark.valueSplit"),
            value: `${expectation.ratePulls.regular} / ${expectation.ratePulls.fest}`,
          },
        ]
      : []),
    {
      label: t("tools.recruitment.spark.valueSparks"),
      value: expectation.sparks,
    },
  ];
}

function SessionMethodology({
  comparison,
}: Pick<SparkComparisonProps, "comparison">) {
  const t = useTranslations();

  return (
    <>
      <section className="flex flex-col gap-2">
        <h4 className="font-semibold">
          {t("tools.recruitment.spark.formulas")}
        </h4>

        <p>{t("tools.recruitment.spark.formulaNeeded")}</p>
        <SparkFormula tex={FORMULAS.needed} />

        <p>{t("tools.recruitment.spark.formulaPickups")}</p>
        <SparkFormula tex={FORMULAS.pickups} />

        <p>{t("tools.recruitment.spark.formulaThreeStars")}</p>
        <SparkFormula tex={FORMULAS.threeStars} />

        <p className="text-muted-foreground">
          {t("tools.recruitment.spark.formulaFest")}
        </p>

        <p>{t("tools.recruitment.spark.formulaCombined")}</p>
        <SparkFormula tex={FORMULAS.outcome} />

        <p>{t("tools.recruitment.spark.formulaCombinedResult")}</p>
        <SparkFormula tex={FORMULAS.combined} />
      </section>

      <section className="flex flex-col gap-2">
        <h4 className="font-semibold">{t("tools.recruitment.spark.charge")}</h4>

        <ChargeRules scope="session" />

        <p>{t("tools.recruitment.spark.chargeMethod")}</p>
        <p>{t("tools.recruitment.spark.chargeDifferenceNote")}</p>
      </section>

      <section className="flex flex-col gap-1">
        <h4 className="font-semibold">
          {t("tools.recruitment.spark.values", {
            scope: "session",
          })}
        </h4>

        <Readout
          items={[
            ...pullValues(t, comparison),
            {
              label: t("tools.recruitment.spark.valueNeededPickups"),
              value: comparison.neededPickups,
            },
            {
              label: t("tools.recruitment.spark.valueNeededThreeStars"),
              value: comparison.neededThreeStars,
            },
            ...ODDS_ROWS.flatMap((row) => {
              const spark = comparison.sparkOdds[row];
              const charge = comparison.chargeOdds[row];

              return [
                {
                  label: t("tools.recruitment.spark.valueSparkOdds", {
                    row,
                  }),
                  value: (
                    <span className={betterColor(spark, charge)}>
                      {formatOdds(spark)}
                    </span>
                  ),
                },
                {
                  label: t("tools.recruitment.spark.valueChargeOdds", {
                    row,
                  }),
                  value: (
                    <span className={betterColor(charge, spark)}>
                      {formatOdds(charge)}
                    </span>
                  ),
                },
              ];
            }),
          ]}
        />
      </section>
    </>
  );
}

function AccountMethodology({ expectation }: SparkExpectationProps) {
  const t = useTranslations();

  return (
    <>
      <section className="flex flex-col gap-2">
        <h4 className="font-semibold">
          {t("tools.recruitment.spark.formulas")}
        </h4>

        <p>{t("tools.recruitment.spark.expectedSpark")}</p>
        <SparkFormula tex={FORMULAS.expectedSpark} />

        <p className="text-muted-foreground">
          {t("tools.recruitment.spark.expectedSparkRates")}
        </p>
      </section>

      <section className="flex flex-col gap-2">
        <h4 className="font-semibold">{t("tools.recruitment.spark.charge")}</h4>

        <ChargeRules scope="account" />

        <p>{t("tools.recruitment.spark.expectedCharge")}</p>
        <SparkFormula tex={FORMULAS.expectedCharge} />
      </section>

      <section className="flex flex-col gap-1">
        <h4 className="font-semibold">
          {t("tools.recruitment.spark.values", {
            scope: "account",
          })}
        </h4>

        <Readout
          items={[
            {
              label: t("tools.recruitment.spark.valueSessions"),
              value: expectation.sessionCount,
            },
            ...pullValues(t, expectation),
            ...EXPECTATION_ROWS.flatMap(({ row }) => {
              const spark = expectation.sparkExpected[row];
              const charge = expectation.chargeExpected[row];

              return [
                {
                  label: t("tools.recruitment.spark.valueSparkExpected", {
                    row,
                  }),
                  value: (
                    <span className={betterColor(spark, charge)}>
                      {formatAverage(spark)}
                    </span>
                  ),
                },
                {
                  label: t("tools.recruitment.spark.valueChargeExpected", {
                    row,
                  }),
                  value: (
                    <span className={betterColor(charge, spark)}>
                      {formatAverage(charge)}
                    </span>
                  ),
                },
              ];
            }),
          ]}
        />
      </section>
    </>
  );
}
