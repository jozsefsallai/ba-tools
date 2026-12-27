import "server-only";

import { getTranslations } from "next-intl/server";
import type { StudentEngraveView } from "@/lib/data/engrave.server";
import type { EngraveBonusView, EngraveMaterial } from "@/lib/engrave";
import { createEngraveNames } from "@/lib/engrave-names";

/** Engrave as short lines, because all its steps as data don't fit in a tool result. */
export async function summarizeEngrave(
  engrave: StudentEngraveView,
  locale: "en" | "ja",
) {
  const t = await getTranslations({
    locale,
  });

  const { stageName, stepName, itemName } = createEngraveNames(t, locale);

  const itemNames = new Map(
    engrave.items.map((item) => [
      item.itemId,
      itemName(item),
    ]),
  );

  function describeBonus({ stat, unit, value }: EngraveBonusView) {
    return `${t(`common.engraveStat.${stat}`)} +${value}${unit === "percent" ? "%" : ""}`;
  }

  function describeMaterial({ itemId, amount }: EngraveMaterial) {
    return `${amount} x ${itemNames.get(itemId) ?? itemId}`;
  }

  return {
    unlocksExLevel6: engrave.unlocksExLevel6,
    totals: {
      bonuses: engrave.totals.bonuses.map(describeBonus),
      credits: engrave.totals.credits,
      materials: engrave.totals.materials.map(describeMaterial),
    },
    stages: engrave.stages.map((stage) => ({
      name: stageName(stage),
      steps: engrave.steps
        .filter((step) => step.stage === stage.stage)
        .map((step) =>
          [
            `${step.step}. ${stepName(step)}`,
            ...step.bonuses.map(describeBonus),
            `${step.credits} credits`,
            ...step.materials.map(describeMaterial),
          ].join(", "),
        ),
    })),
  };
}
