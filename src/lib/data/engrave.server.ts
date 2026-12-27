import "server-only";

import { unstable_cache } from "next/cache";
import { cache } from "react";
import { getGameItems } from "@/lib/data/game-items.server";
import {
  LAYOUT_GAME_DATA_REVALIDATE,
  STUDENTS_CACHE_TAG,
} from "@/lib/data/layout-cache";
import { db } from "@/lib/db";
import {
  ENGRAVE_EX_STEP,
  sumEngraveSteps,
  toEngraveBonus,
} from "@/lib/engrave";
import type { EngraveBonus } from "@/lib/game-data/contract";
import {
  buildEngraveBackgroundUrl,
  buildEngraveIconUrl,
  buildGameItemIconUrl,
} from "@/lib/url";
import type { EngraveStep, StudentEngrave } from "~prisma";

export type StudentEngraveView = NonNullable<
  Awaited<ReturnType<typeof getStudentEngrave>>
>;

const getEngraveSteps = unstable_cache(
  () =>
    db.engraveStep.findMany({
      orderBy: {
        step: "asc",
      },
    }),
  [
    "engrave-steps",
  ],
  {
    revalidate: LAYOUT_GAME_DATA_REVALIDATE,
    tags: [
      STUDENTS_CACHE_TAG,
    ],
  },
);

function toStepView(step: EngraveStep, student: StudentEngrave) {
  const bonuses = student.bonuses as EngraveBonus[];

  const materials = step.materials.map((amount, index) => ({
    itemId: student.materialIds[index],
    amount,
  }));

  if (student.elephId !== null) {
    materials.push({
      itemId: student.elephId,
      amount: step.elephs,
    });
  }

  return {
    step: step.step,
    stage: step.stage,
    grade: step.grade,
    name: step.name,
    nameJP: step.nameJP,
    nameKR: step.nameKR,
    nameTW: step.nameTW,
    nameTH: step.nameTH,
    iconUrl: buildEngraveIconUrl(step.stage, step.grade),
    bonuses: bonuses
      .filter((bonus) => bonus.step === step.step)
      .map(({ stat, value }) => toEngraveBonus(stat, value)),
    credits: step.credits,
    materials: materials.filter(({ amount }) => amount > 0),
  };
}

function toStageViews(steps: EngraveStep[], studentId: string) {
  return [
    ...Map.groupBy(steps, ({ stage }) => stage),
  ].map(([stage, [first]]) => ({
    stage,
    name: first.stageName,
    nameJP: first.stageNameJP,
    nameKR: first.stageNameKR,
    nameTW: first.stageNameTW,
    nameTH: first.stageNameTH,
    backgroundUrl: buildEngraveBackgroundUrl(stage, studentId),
  }));
}

export const getStudentEngrave = cache(async (studentId: string) => {
  const [allSteps, student] = await Promise.all([
    getEngraveSteps(),
    db.studentEngrave.findUnique({
      where: {
        studentId,
      },
    }),
  ]);

  if (!student || allSteps.length === 0) {
    return null;
  }

  const steps = allSteps.filter(
    ({ step }) => step !== ENGRAVE_EX_STEP || student.unlocksExLevel6,
  );

  const stepViews = steps.map((step) => toStepView(step, student));
  const totals = sumEngraveSteps(stepViews);

  const items = await getGameItems(
    totals.materials.map(({ itemId }) => ({
      parcelType: "Item",
      parcelId: itemId,
    })),
  );

  return {
    unlocksExLevel6: student.unlocksExLevel6,
    stages: toStageViews(steps, studentId),
    steps: stepViews,
    totals,
    items: items
      .map(({ itemId, name, nameJP, iconName, rarity }) => ({
        itemId,
        name,
        nameJP,
        iconName,
        iconUrl: buildGameItemIconUrl(iconName),
        rarity,
      }))
      .sort((a, b) => a.itemId - b.itemId),
  };
});
