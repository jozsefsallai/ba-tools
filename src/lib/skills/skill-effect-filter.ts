import type { Messages } from "@/i18n/types";
import { SKILL_TARGETS, type SkillTarget } from "@/lib/skills/skill-targets";
import type { SkillEffectCategory, StudentSkill } from "~prisma";

export const FILTERABLE_EFFECT_CATEGORIES = [
  "Buff",
  "Debuff",
  "CrowdControl",
  "Heal",
] as const satisfies readonly SkillEffectCategory[];

export const SKILL_EFFECT_FILTER_CATEGORIES: SkillEffectFilterCategory[] = [
  "Damage",
  ...FILTERABLE_EFFECT_CATEGORIES,
];

export const DAMAGE_EFFECT_ID = "Damage";

export const SKILL_SLOTS = [
  "EX",
  "Basic",
  "BasicPlus",
  "Enhanced",
  "EnhancedPlus",
  "Sub",
] as const;

const TARGET_BITS: TargetBit[] = [
  ...SKILL_TARGETS,
  "Unknown",
];

// A student's use of an effect is one number holding a target set per skill
// slot. Six slots of six bits don't fit JS's 32-bit bitwise operators, so the
// slots are packed with arithmetic, each SLOT_FIELD times the one before.
const SLOT_FIELD = 2 ** TARGET_BITS.length;

export type FilterableEffectCategory =
  (typeof FILTERABLE_EFFECT_CATEGORIES)[number];

export type SkillEffectFilterCategory = FilterableEffectCategory | "Damage";

export type SkillSlot = (typeof SKILL_SLOTS)[number];

type TargetBit = SkillTarget | "Unknown";

export type SkillEffectFilterOption = {
  id: string;
  category: SkillEffectFilterCategory;
  iconName: string | null;
  iconUrl: string | null;
  name: string | null;
  fallbackName: string | null;
  students: Record<string, number>;
};

export type SkillEffectAlternative = {
  effects: string[];
  slots: SkillSlot[];
  targets: SkillTarget[];
};

export type SkillEffectCondition = SkillEffectAlternative[];

type CompiledAlternative = {
  options: SkillEffectFilterOption[];
  slotIndices: number[];
  targetMask: number;
};

export type SkillEffectFallbackNameKey =
  `tools.students.skillEffects.fallbackNames.${keyof Messages["tools"]["students"]["skillEffects"]["fallbackNames"]}`;

export function isAllyEffectCategory(category: SkillEffectFilterCategory) {
  return category === "Buff" || category === "Heal";
}

export function getSkillSlot(
  skill: Pick<
    StudentSkill,
    "type" | "requiredWeaponGrade" | "requiredGearTier"
  >,
): SkillSlot {
  if (skill.type === "Basic" && skill.requiredGearTier > 0) {
    return "BasicPlus";
  }

  if (skill.type === "Enhanced" && skill.requiredWeaponGrade > 0) {
    return "EnhancedPlus";
  }

  return skill.type;
}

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

function expandEffectToken(
  token: string,
  options: Map<string, SkillEffectFilterOption>,
): string[] {
  if ((FILTERABLE_EFFECT_CATEGORIES as readonly string[]).includes(token)) {
    return [
      ...options.values(),
    ]
      .filter((option) => option.category === token)
      .map((option) => option.id);
  }

  return options.has(token)
    ? [
        token,
      ]
    : [];
}

function splitAlternative(part: string) {
  const [effects = "", slots = "", targets = "", ...rest] = part.split(".");

  return {
    effects: effects.split("~"),
    slots: slots.split("-").filter(Boolean),
    targets: targets.split("-").filter(Boolean),
    extra: rest.length > 0,
  };
}

export function parseSkillEffectConditions(
  value: string | null,
  options: Map<string, SkillEffectFilterOption>,
): SkillEffectCondition[] {
  const conditions: SkillEffectCondition[] = [];

  for (const conditionPart of value?.split(",") ?? []) {
    const condition: SkillEffectCondition = [];

    for (const part of conditionPart.split("|")) {
      const { effects, slots, targets } = splitAlternative(part);

      const known = [
        ...new Set(
          effects.flatMap((token) => expandEffectToken(token, options)),
        ),
      ];

      if (known.length === 0) {
        continue;
      }

      const applicable = getAlternativeTargets(
        known.map((id) => options.get(id)),
      );

      condition.push({
        effects: known,
        slots: SKILL_SLOTS.filter((slot) => slots.includes(slot)),
        targets: applicable.filter((target) => targets.includes(target)),
      });
    }

    if (condition.length > 0) {
      conditions.push(condition);
    }
  }

  return conditions;
}

export function findSkillEffectConditionProblems(
  value: string,
  options: Map<string, SkillEffectFilterOption>,
): string[] {
  const problems: string[] = [];

  for (const part of value.split(/[,|]/)) {
    const { effects, slots, targets, extra } = splitAlternative(part);

    if (extra) {
      problems.push(`"${part}" has more than three "."-separated parts.`);
    }

    const ids = effects.flatMap((token) => {
      const expanded = expandEffectToken(token, options);

      if (expanded.length === 0) {
        problems.push(`Unknown skill effect "${token}".`);
      }

      return expanded;
    });

    for (const slot of slots) {
      if (!(SKILL_SLOTS as readonly string[]).includes(slot)) {
        problems.push(`Unknown skill slot "${slot}".`);
      }
    }

    const applicable: readonly string[] = getAlternativeTargets(
      ids.map((id) => options.get(id)),
    );

    for (const target of targets) {
      if (!(SKILL_TARGETS as readonly string[]).includes(target)) {
        problems.push(`Unknown target "${target}".`);
      } else if (ids.length > 0 && !applicable.includes(target)) {
        problems.push(`"${part}": no effect in it can target ${target}.`);
      }
    }
  }

  return problems;
}

export function getSkillEffectName(
  option: SkillEffectFilterOption,
  translateFallback: (key: SkillEffectFallbackNameKey) => string | null,
): string {
  const translated = option.iconName
    ? translateFallback(
        `tools.students.skillEffects.fallbackNames.${option.iconName}` as SkillEffectFallbackNameKey,
      )
    : null;

  return option.name ?? translated ?? option.fallbackName ?? option.id;
}
