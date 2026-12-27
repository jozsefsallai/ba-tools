import "server-only";

import { unstable_cache } from "next/cache";
import { cache } from "react";
import {
  LAYOUT_GAME_DATA_REVALIDATE,
  SKILL_CARD_VARIANTS_CACHE_TAG,
} from "@/lib/data/layout-cache";
import { db } from "@/lib/db";
import type { SkillCardVariantData } from "@/lib/skill-card";
import {
  buildEffectIconUrl,
  buildSkillCardVariantUrl,
  buildSkillIconUrl,
} from "@/lib/url";
import type {
  SkillEffectCategory,
  SkillEffectText as SkillEffectTextRow,
  SkillLocale,
  SkillType,
  StudentSkillSource,
  StudentSkillText,
} from "~prisma";

export const TEXT_LOCALES: Record<string, SkillLocale[]> = {
  en: [
    "en",
    "jp",
  ],
  ja: [
    "jp",
    "en",
  ],
};

export type StudentSkillView = {
  id: string;
  type: SkillType;
  source: StudentSkillSource;
  sortOrder: number;
  formIndices: number[];
  requiredWeaponGrade: number;
  requiredGearTier: number;
  upgradeOfId: string | null;
  parentId: string | null;
  iconUrl: string | null;
  cardVariantId: string | null;
  maxLevel: number;
  costs: number[];
  name: string;
  templates: string[];
  levelTemplates: number[];
  params: string[][];
  useCondition: string | null;
  isFallback: boolean;
  /** Levels whose text alone is in the other language. */
  fallbackLevels: number[];
  effectIds: string[];
};

type SkillLevelTexts = Pick<
  StudentSkillView,
  "templates" | "levelTemplates" | "params"
>;

export type SkillEffectText = {
  name: string;
  description: string | null;
  suffix: string | null;
};

export type SkillEffectView = {
  id: string;
  category: SkillEffectCategory;
  iconUrl: string | null;
  text: SkillEffectText | null;
  fallbackText: SkillEffectText | null;
};

export type StudentSkillsView = {
  skills: StudentSkillView[];
  effects: Record<string, SkillEffectView>;
};

function pick<
  T extends {
    locale: SkillLocale;
  },
>(texts: T[], locales: SkillLocale[]): T | null {
  for (const locale of locales) {
    const text = texts.find((t) => t.locale === locale);

    if (text) {
      return text;
    }
  }

  return null;
}

function levelTemplate(
  text: Pick<StudentSkillText, "templates" | "levelTemplates">,
  index: number,
) {
  return text.templates[text.levelTemplates[index]];
}

/**
 * The text's levels up to `maxLevel`. The ones it doesn't have (EX level 6, until
 * Global gets it) come from the other language.
 */
function fillLevels(
  text: StudentSkillText,
  texts: StudentSkillText[],
  maxLevel: number,
) {
  const filled: SkillLevelTexts = {
    templates: [
      ...text.templates,
    ],
    levelTemplates: [
      ...text.levelTemplates,
    ],
    params: [
      ...(text.params as string[][]),
    ],
  };

  const fallbackLevels: number[] = [];

  // A skill without a description has no levels at all.
  if (text.levelTemplates.length === 0) {
    return {
      ...filled,
      fallbackLevels,
    };
  }

  for (let index = 0; index < maxLevel; index++) {
    if (levelTemplate(text, index)) {
      continue;
    }

    const other = texts.find((candidate) => levelTemplate(candidate, index));

    if (!other) {
      continue;
    }

    filled.levelTemplates[index] = filled.templates.length;
    filled.templates.push(levelTemplate(other, index));
    filled.params[index] = (other.params as string[][])[index];
    fallbackLevels.push(index + 1);
  }

  return {
    ...filled,
    fallbackLevels,
  };
}

function effectText(
  texts: SkillEffectTextRow[],
  locale: SkillLocale,
): SkillEffectText | null {
  const text = texts.find((candidate) => candidate.locale === locale);

  if (!text) {
    return null;
  }

  return {
    name: text.name,
    description: text.description,
    suffix: text.suffix,
  };
}

export const getStudentSkills = cache(
  async (studentId: string, locale: string): Promise<StudentSkillsView> => {
    const locales = TEXT_LOCALES[locale] ?? TEXT_LOCALES.en;

    const rows = await db.studentSkill.findMany({
      where: {
        studentId,
      },
      orderBy: {
        sortOrder: "asc",
      },
      include: {
        texts: {
          where: {
            locale: {
              in: locales,
            },
          },
        },
        effects: {
          select: {
            effect: {
              include: {
                texts: {
                  where: {
                    locale: {
                      in: locales,
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    const effects: Record<string, SkillEffectView> = {};
    const skills: StudentSkillView[] = [];

    for (const row of rows) {
      const text = pick(row.texts, locales);

      if (!text) {
        continue;
      }

      for (const { effect } of row.effects) {
        effects[effect.id] ??= {
          id: effect.id,
          category: effect.category,
          iconUrl: effect.iconName ? buildEffectIconUrl(effect.iconName) : null,
          text: effectText(effect.texts, locales[0]),
          fallbackText: effectText(effect.texts, locales[1]),
        };
      }

      skills.push({
        id: row.id,
        type: row.type,
        source: row.source,
        sortOrder: row.sortOrder,
        formIndices: row.formIndices,
        requiredWeaponGrade: row.requiredWeaponGrade,
        requiredGearTier: row.requiredGearTier,
        upgradeOfId: row.upgradeOfId,
        parentId: row.parentId,
        iconUrl: row.iconName ? buildSkillIconUrl(row.iconName) : null,
        cardVariantId: row.cardTexture,
        maxLevel: row.maxLevel,
        costs: row.costs,
        name: text.name,
        ...fillLevels(text, row.texts, row.maxLevel),
        useCondition: text.useCondition,
        isFallback: text.locale !== locales[0],
        effectIds: row.effects.map(({ effect }) => effect.id),
      });
    }

    return {
      skills,
      effects,
    };
  },
);

export const getSkillCardVariants = unstable_cache(
  async (locale: string): Promise<Record<string, SkillCardVariantData[]>> => {
    const locales = TEXT_LOCALES[locale] ?? TEXT_LOCALES.en;

    const rows = await db.studentSkill.findMany({
      where: {
        cardTexture: {
          not: null,
        },
      },
      orderBy: {
        sortOrder: "asc",
      },
      select: {
        studentId: true,
        cardTexture: true,
        texts: {
          where: {
            locale: {
              in: locales,
            },
          },
          select: {
            locale: true,
            name: true,
          },
        },
      },
    });

    const variants: Record<string, SkillCardVariantData[]> = {};

    for (const row of rows) {
      const id = row.cardTexture;

      variants[row.studentId] ??= [];

      const list = variants[row.studentId];

      if (!id || list.some((v) => v.id === id)) {
        continue;
      }

      list.push({
        id,
        name: pick(row.texts, locales)?.name ?? id,
        image: buildSkillCardVariantUrl(id),
      });
    }

    return variants;
  },
  [
    "skill-card-variants",
  ],
  {
    revalidate: LAYOUT_GAME_DATA_REVALIDATE,
    tags: [
      SKILL_CARD_VARIANTS_CACHE_TAG,
    ],
  },
);
