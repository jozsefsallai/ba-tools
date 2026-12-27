"use client";

import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useMemo, useState } from "react";
import { EngraveSteps } from "@/app/[locale]/students/[id]/_components/engrave-steps";
import {
  CREDITS_ICON_URL,
  type EngraveItem,
  type EngraveRange,
  type EngraveStageItem,
  type EngraveStepItem,
} from "@/app/[locale]/students/[id]/_lib/engrave-stages";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  ENGRAVE_EX_STEP,
  type EngraveBonusView,
  type EngraveStat,
  sumEngraveSteps,
} from "@/lib/engrave";

type StudentEngravePanelProps = {
  stages: EngraveStageItem[];
  steps: EngraveStepItem[];
  items: EngraveItem[];
  note?: string;
};

type RangeControlProps = {
  steps: EngraveStepItem[];
  range: EngraveRange;
  onChange: (range: EngraveRange) => void;
};

type TotalRowProps = {
  iconUrl?: string;
  label: ReactNode;
  value: ReactNode;
};

function groupByStat(bonuses: EngraveBonusView[]): [
  EngraveStat,
  EngraveBonusView[],
][] {
  const stats = new Set(bonuses.map(({ stat }) => stat));

  return [
    ...stats,
  ].map((stat) => [
    stat,
    bonuses.filter((bonus) => bonus.stat === stat),
  ]);
}

function RangeControl({ steps, range, onChange }: RangeControlProps) {
  const t = useTranslations();

  const { from, to } = range;
  const isEverything = from === 1 && to === steps.length;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-8 items-center justify-between gap-3">
        <span className="text-sm font-semibold tabular-nums" aria-live="polite">
          {from === to
            ? t("tools.students.detail.engrave.single", {
                step: from,
              })
            : t("tools.students.detail.engrave.range", range)}
        </span>

        {!isEverything && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              onChange({
                from: 1,
                to: steps.length,
              })
            }
          >
            {t("tools.students.detail.engrave.allSteps")}
          </Button>
        )}
      </div>

      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would need a legend */}
      <div
        role="group"
        aria-label={t("tools.students.detail.engrave.rangeLabel")}
      >
        <Slider
          min={1}
          max={steps.length}
          step={1}
          value={[
            from,
            to,
          ]}
          onValueChange={([nextFrom, nextTo]) =>
            onChange({
              from: nextFrom,
              to: nextTo,
            })
          }
        />
      </div>
    </div>
  );
}

function TotalRow({ iconUrl, label, value }: TotalRowProps) {
  return (
    <div className="flex min-h-10 items-center gap-3 px-3 py-1.5">
      {/* The files have wide empty sides */}
      {iconUrl && (
        <img
          src={iconUrl}
          alt=""
          loading="lazy"
          className="-mx-1.5 h-10 w-auto shrink-0"
        />
      )}

      <dt className="min-w-0 flex-1 text-sm">{label}</dt>

      <dd className="font-nexon-football-gothic shrink-0 text-right text-base font-bold tabular-nums">
        {value}
      </dd>
    </div>
  );
}

export function StudentEngravePanel({
  stages,
  steps,
  items,
  note,
}: StudentEngravePanelProps) {
  const t = useTranslations();

  const locale = useLocale();
  const numberFormat = new Intl.NumberFormat(locale);

  const [range, setRange] = useState<EngraveRange>({
    from: 1,
    to: steps.length,
  });

  const totals = useMemo(
    () =>
      sumEngraveSteps(
        steps.filter(({ step }) => step >= range.from && step <= range.to),
      ),
    [
      steps,
      range,
    ],
  );

  const itemsById = useMemo(
    () =>
      new Map(
        items.map((item) => [
          item.itemId,
          item,
        ]),
      ),
    [
      items,
    ],
  );

  function formatBonus({ unit, value }: EngraveBonusView) {
    return `+${numberFormat.format(value)}${unit === "percent" ? "%" : ""}`;
  }

  return (
    <div className="@container">
      <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-[20rem_minmax(0,1fr)] @5xl:grid-rows-[auto_1fr] @7xl:grid-cols-[24rem_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          <RangeControl steps={steps} range={range} onChange={setRange} />

          <div className="grid grid-cols-1 items-start gap-4 @2xl:grid-cols-2 @5xl:grid-cols-1">
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">
                {t("tools.students.detail.engrave.bonuses")}
              </h3>

              <dl className="bg-background divide-y rounded-lg border">
                {groupByStat(totals.bonuses).map(([stat, bonuses]) => (
                  <TotalRow
                    key={stat}
                    label={t(`common.engraveStat.${stat}`)}
                    value={bonuses.map(formatBonus).join(", ")}
                  />
                ))}

                {range.to === ENGRAVE_EX_STEP && (
                  <TotalRow
                    label={t("tools.students.detail.engrave.exSkill")}
                    value={t("tools.students.detail.engrave.exSkillLevel")}
                  />
                )}
              </dl>
            </div>

            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">
                {t("tools.students.detail.engrave.materials")}
              </h3>

              <dl className="bg-background divide-y rounded-lg border">
                <TotalRow
                  iconUrl={CREDITS_ICON_URL}
                  label={t("tools.students.detail.engrave.credits")}
                  value={numberFormat.format(totals.credits)}
                />

                {totals.materials.map(({ itemId, amount }) => {
                  const item = itemsById.get(itemId);

                  return (
                    <TotalRow
                      key={itemId}
                      iconUrl={item?.iconUrl}
                      label={item?.name ?? itemId}
                      value={`×${numberFormat.format(amount)}`}
                    />
                  );
                })}
              </dl>
            </div>
          </div>
        </div>

        <div className="min-w-0 @5xl:col-start-2 @5xl:row-span-2 @5xl:row-start-1">
          <EngraveSteps
            stages={stages}
            steps={steps}
            itemsById={itemsById}
            range={range}
            formatBonus={formatBonus}
          />
        </div>

        {note && (
          <p className="text-muted-foreground max-w-prose text-xs">{note}</p>
        )}
      </div>
    </div>
  );
}
