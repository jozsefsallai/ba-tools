"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import { useLocale, useTranslations } from "next-intl";
import {
  CREDITS_ICON_URL,
  ENGRAVE_STAGE_STYLES,
  type EngraveItem,
  type EngraveRange,
  type EngraveStageItem,
  type EngraveStepItem,
} from "@/app/[locale]/students/[id]/_lib/engrave-stages";
import { MaskIcon } from "@/components/common/mask-icon";
import { ENGRAVE_EX_STEP, type EngraveBonusView } from "@/lib/engrave";
import { cn } from "@/lib/utils";

type ItemsById = Map<number, EngraveItem>;

type EngraveStepsProps = {
  stages: EngraveStageItem[];
  steps: EngraveStepItem[];
  itemsById: ItemsById;
  range: EngraveRange;
  formatBonus: (bonus: EngraveBonusView) => string;
};

type EngraveStepRowProps = Pick<
  EngraveStepsProps,
  "itemsById" | "formatBonus"
> & {
  step: EngraveStepItem;
  isInRange: boolean;
};

type StepCostProps = {
  item: Pick<EngraveItem, "name"> & Partial<Pick<EngraveItem, "iconUrl">>;
  amount: number;
  className?: string;
};

function StepCost({ item, amount, className }: StepCostProps) {
  const t = useTranslations();

  const locale = useLocale();
  const formatted = new Intl.NumberFormat(locale).format(amount);

  return (
    <li
      title={item.name}
      className={cn("flex items-center gap-1.5", className)}
    >
      {/* The files have wide empty sides */}
      {item.iconUrl ? (
        <img
          src={item.iconUrl}
          alt=""
          loading="lazy"
          className="-mx-1.5 h-9 w-auto shrink-0 @xl:h-10"
        />
      ) : (
        <span aria-hidden>{item.name}</span>
      )}

      <span aria-hidden className="font-nexon-football-gothic tabular-nums">
        {formatted}
      </span>

      <span className="sr-only">
        {t("tools.students.detail.engrave.amount", {
          amount: formatted,
          name: item.name,
        })}
      </span>
    </li>
  );
}

function EngraveStepRow({
  step,
  itemsById,
  isInRange,
  formatBonus,
}: EngraveStepRowProps) {
  const t = useTranslations();

  const isKeyStone = step.grade === "KeyStone";
  const styles = ENGRAVE_STAGE_STYLES[step.stage];

  return (
    <li
      className={cn(
        "flex flex-col gap-2 px-3 py-2 transition-opacity duration-200 @xl:flex-row @xl:items-center @xl:gap-4",
        isKeyStone && styles.tint,
        !isInRange && "opacity-40",
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span
          className={cn(
            "flex size-9 shrink-0 -skew-x-12 items-center justify-center rounded-sm",
            isKeyStone
              ? cn("text-white", styles.plate)
              : cn(styles.tint, styles.text),
          )}
        >
          <MaskIcon src={step.iconUrl} className="size-7 skew-x-12" />
        </span>

        <span className="font-nexon-football-gothic text-foreground/75 w-6 shrink-0 text-center text-lg font-bold tabular-nums">
          {step.step}
        </span>

        <div className="flex min-w-0 flex-col">
          <span className="text-sm font-medium">{step.name}</span>

          {step.bonuses.map((bonus) => (
            <span
              key={`${bonus.stat}-${bonus.unit}`}
              className="text-foreground/75 text-sm"
            >
              {`${t(`common.engraveStat.${bonus.stat}`)} `}

              <span className="font-semibold text-sky-800 tabular-nums dark:text-sky-300">
                {formatBonus(bonus)}
              </span>
            </span>
          ))}

          {step.step === ENGRAVE_EX_STEP && (
            <span className="text-foreground/75 text-sm">
              {`${t("tools.students.detail.engrave.exSkill")} `}

              <span className="font-semibold text-sky-800 dark:text-sky-300">
                {t("tools.students.detail.engrave.exSkillLevel")}
              </span>
            </span>
          )}
        </div>
      </div>

      <ul className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 pl-10 text-sm @xl:justify-end @xl:pl-0">
        {step.materials.map(({ itemId, amount }) => (
          <StepCost
            key={itemId}
            item={
              itemsById.get(itemId) ?? {
                name: String(itemId),
              }
            }
            amount={amount}
            className="@xl:min-w-19"
          />
        ))}

        <StepCost
          item={{
            iconUrl: CREDITS_ICON_URL,
            name: t("tools.students.detail.engrave.credits"),
          }}
          amount={step.credits}
          className="@xl:w-28"
        />
      </ul>
    </li>
  );
}

export function EngraveSteps({
  stages,
  steps,
  itemsById,
  range,
  formatBonus,
}: EngraveStepsProps) {
  const t = useTranslations();

  return (
    <TabsPrimitive.Root
      defaultValue={stages[0].stage}
      className="flex flex-col gap-3"
    >
      <TabsPrimitive.List
        aria-label={t("tools.students.detail.engrave.stages")}
        className="grid grid-cols-3 gap-2 px-1 sm:flex"
      >
        {stages.map(({ stage, name }) => (
          <TabsPrimitive.Trigger
            key={stage}
            value={stage}
            className={cn(
              "bg-muted text-muted-foreground hover:text-foreground focus-visible:ring-ring min-h-10 -skew-x-12 rounded-sm px-2 py-1.5 text-xs leading-tight font-semibold sm:min-h-9 sm:px-3.5 sm:text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 data-[state=active]:text-white",
              ENGRAVE_STAGE_STYLES[stage].activePlate,
            )}
          >
            <span className="inline-block skew-x-12">{name}</span>
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>

      {stages.map(({ stage, backgroundUrl }) => (
        <TabsPrimitive.Content
          key={stage}
          value={stage}
          className="@container rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="bg-background relative isolate overflow-hidden rounded-lg border">
            <img
              src={backgroundUrl}
              alt=""
              loading="lazy"
              className="absolute inset-0 -z-10 size-full object-cover"
            />

            {/* Dimmed the most behind the text, which is at the sides on wide screens */}
            <div className="bg-background/80 from-background/85 via-background/55 to-background/85 absolute inset-0 -z-10 @xl:bg-transparent @xl:bg-linear-to-r" />

            <ol className="divide-foreground/10 divide-y">
              {steps
                .filter((step) => step.stage === stage)
                .map((step) => (
                  <EngraveStepRow
                    key={step.step}
                    step={step}
                    itemsById={itemsById}
                    isInRange={step.step >= range.from && step.step <= range.to}
                    formatBonus={formatBonus}
                  />
                ))}
            </ol>
          </div>
        </TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  );
}
