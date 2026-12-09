import type { SkillEffectCategory, SkillType } from "@/lib/db/client";
import { SKILL_TARGETS, type SkillTarget } from "@/lib/skills/skill-targets";

export const FILTERABLE_EFFECT_CATEGORIES = [
  "Buff",
  "Debuff",
  "CrowdControl",
  "Heal",
] as const satisfies readonly SkillEffectCategory[];

export type FilterableEffectCategory =
  (typeof FILTERABLE_EFFECT_CATEGORIES)[number];

export type SkillEffectFilterCategory = FilterableEffectCategory | "Damage";

export const SKILL_EFFECT_FILTER_CATEGORIES: SkillEffectFilterCategory[] = [
  "Damage",
  ...FILTERABLE_EFFECT_CATEGORIES,
];

export function isAllyEffectCategory(category: SkillEffectFilterCategory) {
  return category === "Buff" || category === "Heal";
}

export const DAMAGE_EFFECT_ID = "Damage";

export const SKILL_SLOTS = [
  "EX",
  "Basic",
  "BasicPlus",
  "Enhanced",
  "EnhancedPlus",
  "Sub",
] as const;

export type SkillSlot = (typeof SKILL_SLOTS)[number];

export function getSkillSlot(skill: {
  type: SkillType;
  requiredWeaponGrade: number;
  requiredGearTier: number;
}): SkillSlot {
  if (skill.type === "Basic" && skill.requiredGearTier > 0) {
    return "BasicPlus";
  }

  if (skill.type === "Enhanced" && skill.requiredWeaponGrade > 0) {
    return "EnhancedPlus";
  }

  return skill.type;
}

type TargetBit = SkillTarget | "Unknown";

const TARGET_BITS: TargetBit[] = [
  ...SKILL_TARGETS,
  "Unknown",
];

const SLOT_FIELD = 2 ** TARGET_BITS.length;

export function skillTargetBit(target: TargetBit): number {
  return 1 << TARGET_BITS.indexOf(target);
}

export function packSlotTargets(masks: Partial<Record<SkillSlot, number>>) {
  return SKILL_SLOTS.reduce(
    (value, slot, index) => value + (masks[slot] ?? 0) * SLOT_FIELD ** index,
    0,
  );
}

function slotTargets(value: number, index: number): number {
  return Math.floor(value / SLOT_FIELD ** index) % SLOT_FIELD;
}

export type SkillEffectFilterOption = {
  id: string;
  category: SkillEffectFilterCategory;
  iconName: string | null;
  iconUrl: string | null;
  name: string | null;
  fallbackName: string | null;
  students: Record<string, number>;
};

export function getApplicableTargets(
  category: SkillEffectFilterCategory,
): SkillTarget[] {
  return isAllyEffectCategory(category)
    ? [
        ...SKILL_TARGETS,
      ]
    : [
        "Single",
        "Area",
      ];
}

export function resolveSkillEffectOptions(
  ids: Iterable<string>,
  options: Map<string, SkillEffectFilterOption>,
): SkillEffectFilterOption[] {
  return [
    ...ids,
  ].flatMap((id) => {
    const option = options.get(id);
    return option
      ? [
          option,
        ]
      : [];
  });
}

export type SkillEffectAlternative = {
  effects: string[];
  slots: SkillSlot[];
  targets: SkillTarget[];
};

export type SkillEffectCondition = SkillEffectAlternative[];

export function getAlternativeTargets(
  effects: (SkillEffectFilterOption | undefined)[],
): SkillTarget[] {
  const applicable = new Set(
    effects.flatMap((option) =>
      option ? getApplicableTargets(option.category) : [],
    ),
  );

  return SKILL_TARGETS.filter((target) => applicable.has(target));
}

type CompiledAlternative = {
  options: SkillEffectFilterOption[];
  slotIndices: number[];
  targetMask: number;
};

function compileAlternative(
  alternative: SkillEffectAlternative,
  options: Map<string, SkillEffectFilterOption>,
): CompiledAlternative {
  const slots = alternative.slots.length > 0 ? alternative.slots : SKILL_SLOTS;

  const targets =
    alternative.targets.length > 0 ? alternative.targets : TARGET_BITS;

  return {
    options: resolveSkillEffectOptions(alternative.effects, options),
    slotIndices: slots.map((slot) => SKILL_SLOTS.indexOf(slot)),
    targetMask: targets.reduce((mask, t) => mask | skillTargetBit(t), 0),
  };
}

function meetsAlternative(
  alternative: CompiledAlternative,
  studentId: string,
): boolean {
  return alternative.options.some((option) => {
    const value = option.students[studentId];
    return (
      value !== undefined &&
      alternative.slotIndices.some(
        (index) => (slotTargets(value, index) & alternative.targetMask) !== 0,
      )
    );
  });
}

export function createConditionMatcher(
  condition: SkillEffectCondition,
  options: Map<string, SkillEffectFilterOption>,
): (studentId: string) => boolean {
  const compiled = condition.map((a) => compileAlternative(a, options));
  return (studentId) => compiled.some((a) => meetsAlternative(a, studentId));
}

export function createSkillEffectMatcher(
  conditions: SkillEffectCondition[],
  options: Map<string, SkillEffectFilterOption>,
): ((studentId: string) => boolean) | null {
  if (conditions.length === 0) {
    return null;
  }

  const matchers = conditions.map((c) => createConditionMatcher(c, options));
  return (studentId) => matchers.every((meets) => meets(studentId));
}

export function formatSkillEffectConditions(
  conditions: SkillEffectCondition[],
): string {
  return conditions
    .map((condition) =>
      condition
        .map((a) =>
          [
            a.effects.join("~"),
            a.slots.join("-"),
            a.targets.join("-"),
          ]
            .join(".")
            .replace(/\.+$/, ""),
        )
        .join("|"),
    )
    .join(",");
}

export function parseSkillEffectConditions(
  value: string | null,
  options: Map<string, SkillEffectFilterOption>,
): SkillEffectCondition[] {
  const conditions: SkillEffectCondition[] = [];

  for (const conditionPart of value?.split(",") ?? []) {
    const condition: SkillEffectCondition = [];

    for (const part of conditionPart.split("|")) {
      const [effects = "", slots = "", targets = ""] = part.split(".");
      const known = [
        ...new Set(effects.split("~")),
      ].filter((id) => options.has(id));

      if (known.length === 0) {
        continue;
      }

      const applicable = getAlternativeTargets(
        known.map((id) => options.get(id)),
      );

      condition.push({
        effects: known,
        slots: SKILL_SLOTS.filter((slot) => slots.split("-").includes(slot)),
        targets: applicable.filter((target) =>
          targets.split("-").includes(target),
        ),
      });
    }

    if (condition.length > 0) {
      conditions.push(condition);
    }
  }

  return conditions;
}
