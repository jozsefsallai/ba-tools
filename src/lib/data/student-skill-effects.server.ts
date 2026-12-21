import "server-only";

import { unstable_cache } from "next/cache";
import {
  LAYOUT_GAME_DATA_REVALIDATE,
  STUDENT_SKILL_EFFECTS_CACHE_TAG,
} from "@/lib/data/layout-cache";
import { TEXT_LOCALES } from "@/lib/data/student-skills.server";
import { db } from "@/lib/db";
import {
  DAMAGE_EFFECT_ID,
  FILTERABLE_EFFECT_CATEGORIES,
  type FilterableEffectCategory,
  getSkillSlot,
  isAllyEffectCategory,
  packSlotTargets,
  type SkillEffectFilterOption,
  type SkillSlot,
  skillTargetBit,
} from "@/lib/skills/skill-effect-filter";
import { getSkillEffectLinkCode } from "@/lib/skills/skill-effect-link";
import {
  analyzeSkillTargets,
  type SkillTarget,
  type SkillTextEffect,
} from "@/lib/skills/skill-targets";
import { buildEffectIconUrl } from "@/lib/url";
import type { Prisma, SkillEffectText, SkillLocale } from "~prisma";

const EXTRA_FILTER_EFFECTS = [
  "Buff_Dispel_Debuff",
];

const FILTER_EFFECTS: Prisma.SkillEffectWhereInput = {
  category: {
    in: [
      ...FILTERABLE_EFFECT_CATEGORIES,
    ],
  },
  OR: [
    {
      filterable: true,
    },
    {
      id: {
        in: EXTRA_FILTER_EFFECTS,
      },
    },
  ],
};

type SlotTargetsByStudent = Record<string, Partial<Record<SkillSlot, number>>>;

function nameIn(
  texts: Pick<SkillEffectText, "locale" | "name">[],
  locale: SkillLocale,
) {
  return texts.find((text) => text.locale === locale)?.name || null;
}

function packStudents(students: SlotTargetsByStudent = {}) {
  return Object.fromEntries(
    Object.entries(students).map(([id, slots]) => [
      id,
      packSlotTargets(slots),
    ]),
  );
}

function warnAboutSharedLinkCodes(options: SkillEffectFilterOption[]) {
  const idsByCode = new Map<string, string>();

  for (const { id, linkCode } of options) {
    if (!linkCode) {
      continue;
    }

    const other = idsByCode.get(linkCode);

    if (other) {
      console.warn(
        `Skill effects ${other} and ${id} have the same link code (${linkCode}), so links to one of them open the other.`,
      );
    }

    idsByCode.set(linkCode, id);
  }
}

export const getSkillEffectFilterOptions = unstable_cache(
  async (locale: string): Promise<SkillEffectFilterOption[]> => {
    const textLocale = (TEXT_LOCALES[locale] ?? TEXT_LOCALES.en)[0];

    const [effects, skills] = await Promise.all([
      db.skillEffect.findMany({
        where: FILTER_EFFECTS,
        select: {
          id: true,
          hash: true,
          category: true,
          iconName: true,
          texts: {
            where: {
              locale: {
                in: [
                  textLocale,
                  "jp",
                ],
              },
            },
            select: {
              locale: true,
              name: true,
            },
          },
        },
      }),
      db.studentSkill.findMany({
        select: {
          studentId: true,
          type: true,
          requiredWeaponGrade: true,
          requiredGearTier: true,
          texts: {
            where: {
              locale: "jp",
            },
            select: {
              templates: true,
            },
          },
          effects: {
            where: {
              effect: FILTER_EFFECTS,
            },
            select: {
              effectId: true,
            },
          },
        },
      }),
    ]);

    const textEffects = new Map<string, SkillTextEffect>(
      effects.map((effect) => [
        effect.id,
        {
          id: effect.id,
          side: isAllyEffectCategory(
            effect.category as FilterableEffectCategory,
          )
            ? "ally"
            : "enemy",
          jpName: nameIn(effect.texts, "jp"),
        },
      ]),
    );

    // Effect id → student id → slot → target bits
    const uses = new Map<string, SlotTargetsByStudent>();

    function addUse(
      effectId: string,
      studentId: string,
      slot: SkillSlot,
      targets: Set<SkillTarget> | null | undefined,
    ) {
      const bits = targets
        ? [
            ...targets,
          ].reduce((mask, target) => mask | skillTargetBit(target), 0)
        : skillTargetBit("Unknown");

      const students = uses.get(effectId) ?? {};

      const slots = students[studentId] ?? {};
      slots[slot] = (slots[slot] ?? 0) | bits;

      students[studentId] = slots;

      uses.set(effectId, students);
    }

    for (const skill of skills) {
      const slot = getSkillSlot(skill);

      // The highest level's description, which mentions every effect.
      const template = skill.texts[0]?.templates.at(-1) ?? "";

      const analysis = analyzeSkillTargets(
        template,
        skill.effects
          .map(({ effectId }) => textEffects.get(effectId))
          .filter((effect) => effect !== undefined),
      );

      for (const { effectId } of skill.effects) {
        addUse(effectId, skill.studentId, slot, analysis.effects.get(effectId));
      }

      if (analysis.damage) {
        addUse(DAMAGE_EFFECT_ID, skill.studentId, slot, analysis.damage);
      }
    }

    const options: SkillEffectFilterOption[] = effects
      .filter((effect) => uses.has(effect.id))
      .map((effect) => ({
        id: effect.id,
        category: effect.category as FilterableEffectCategory,
        iconName: effect.iconName,
        iconUrl: effect.iconName ? buildEffectIconUrl(effect.iconName) : null,
        name: nameIn(effect.texts, textLocale),
        fallbackName: nameIn(effect.texts, "jp"),
        linkCode: getSkillEffectLinkCode(effect.hash),
        students: packStudents(uses.get(effect.id)),
      }));

    warnAboutSharedLinkCodes(options);

    const damage = uses.get(DAMAGE_EFFECT_ID);

    if (damage) {
      options.push({
        id: DAMAGE_EFFECT_ID,
        category: "Damage",
        iconName: DAMAGE_EFFECT_ID,
        iconUrl: null,
        name: null,
        fallbackName: null,
        linkCode: null,
        students: packStudents(damage),
      });
    }

    return options.sort(
      (a, b) =>
        Object.keys(b.students).length - Object.keys(a.students).length ||
        a.id.localeCompare(b.id),
    );
  },
  [
    "student-skill-effect-options",
  ],
  {
    revalidate: LAYOUT_GAME_DATA_REVALIDATE,
    tags: [
      STUDENT_SKILL_EFFECTS_CACHE_TAG,
    ],
  },
);
