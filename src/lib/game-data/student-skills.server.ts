import type { SkillLocale as DbSkillLocale } from "~prisma";
import { db } from "../db";
import type {
  ExtractStudentSkillsResult,
  SkillEffectData,
  SkillLocale,
  SkillStudent,
  StudentSkillData,
} from "./contract";
import {
  resolveAllImageStudents,
  resolveImageStudents,
} from "./existing-students.server";
import { requireGlobal } from "./require-global";

export type SaveStudentSkillsResult = {
  effects: number;
  students: number;
  skills: number;
};

export async function resolveSkillStudents(
  devNames?: string[],
): Promise<SkillStudent[]> {
  return devNames && devNames.length > 0
    ? resolveImageStudents(devNames)
    : resolveAllImageStudents();
}

function entries<T>(record: Partial<Record<SkillLocale, T>>) {
  return Object.entries(record) as [
    DbSkillLocale,
    T,
  ][];
}

export function toEffectRow(effect: SkillEffectData) {
  return {
    id: effect.id,
    category: effect.category,
    iconName: effect.iconName,
    filterable: effect.filterable,
  };
}

export function toSkillRow(skill: StudentSkillData) {
  return {
    id: skill.id,
    studentId: skill.studentId,
    groupId: skill.groupId,
    type: skill.type,
    source: skill.source,
    sortOrder: skill.sortOrder,
    formIndices: skill.formIndices,
    requiredWeaponGrade: skill.requiredWeaponGrade,
    requiredGearTier: skill.requiredGearTier,
    upgradeOfId: skill.upgradeOfId,
    parentId: skill.parentId,
    iconName: skill.iconName,
    cardTexture: skill.cardTexture,
    maxLevel: skill.maxLevel,
    levelCount: skill.levelCount,
    costs: skill.costs,
    stats: skill.stats,
  };
}

export async function saveStudentSkills(
  result: ExtractStudentSkillsResult,
): Promise<SaveStudentSkillsResult> {
  requireGlobal(result.gameVersion.global, result.warnings);

  for (const effect of result.effects) {
    const hash = String(effect.hash);

    // An effect's id changes from its hash to its key once a description tags it
    const fields = toEffectRow(effect);

    await db.skillEffect.upsert({
      where: {
        hash,
      },
      create: {
        hash,
        ...fields,
      },
      update: fields,
    });
  }

  const effectIds = result.effects.map((e) => e.id);

  const studentIds = [
    ...new Set(result.skills.map((s) => s.studentId)),
  ];

  await db.$transaction(
    async (tx) => {
      await tx.skillEffectText.deleteMany({
        where: {
          effectId: {
            in: effectIds,
          },
        },
      });

      await tx.skillEffectText.createMany({
        data: result.effects.flatMap((effect) =>
          entries(effect.texts).map(([locale, text]) => ({
            effectId: effect.id,
            locale,
            ...text,
          })),
        ),
      });

      await tx.studentSkill.deleteMany({
        where: {
          studentId: {
            in: studentIds,
          },
        },
      });

      await tx.studentSkill.createMany({
        data: result.skills.map(toSkillRow),
      });

      await tx.studentSkillText.createMany({
        data: result.skills.flatMap((skill) =>
          entries(skill.texts).map(([locale, text]) => ({
            skillId: skill.id,
            locale,
            ...text,
          })),
        ),
      });

      await tx.studentSkillEffect.createMany({
        data: result.skills.flatMap((skill) =>
          skill.effectIds.map((effectId) => ({
            skillId: skill.id,
            effectId,
          })),
        ),
      });
    },
    {
      maxWait: 10_000,
      timeout: 120_000,
    },
  );

  return {
    effects: result.effects.length,
    students: studentIds.length,
    skills: result.skills.length,
  };
}
