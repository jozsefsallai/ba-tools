import type {
  StudentSkillsView,
  StudentSkillView,
} from "@/lib/data/student-skills.server";
import { regularMaxLevel } from "@/lib/skills/skill-levels";

function renderTemplate(
  template: string,
  params: string[],
  effects: StudentSkillsView["effects"],
  isFallback: boolean,
) {
  return template
    .replace(/\{p:(\d+)\}/g, (_, index) => params[Number(index)] ?? "")
    .replace(/\{d:([^:}]+):(\d+)\}/g, (_, effectId, index) => {
      const value = params[Number(index)] ?? "";
      const effect = effects[effectId];
      const suffix = (isFallback ? effect?.fallbackText : effect?.text)?.suffix;

      return suffix ? ` (${suffix.replace("[0]", value)})` : ` (${value})`;
    })
    .replace(/\{e:[^}]+\}|\{\/e\}|\{s:[^}]+\}|\{\/s\}/g, "")
    .replaceAll("{{", "{");
}

function summarizeLevel(
  skill: StudentSkillView,
  level: number,
  effects: StudentSkillsView["effects"],
) {
  const templateIndex = skill.levelTemplates[level - 1] ?? 0;

  return {
    cost: skill.costs[level - 1],
    description: renderTemplate(
      skill.templates[templateIndex] ?? "",
      skill.params[level - 1] ?? [],
      effects,
      skill.isFallback || skill.fallbackLevels.includes(level),
    ),
  };
}

/**
 * Each skill at its highest level, as plain text, instead of every level's data. The
 * EX level that takes Engrave comes separately, so it isn't mistaken for the usual one.
 */
export function summarizeSkills({ skills, effects }: StudentSkillsView) {
  return skills.map((skill) => {
    const level = regularMaxLevel(skill);

    return {
      name: skill.name,
      type: skill.type,
      source: skill.source,
      maxLevel: level,
      ...summarizeLevel(skill, level, effects),
      withMindscapeBloom:
        skill.maxLevel > level
          ? {
              level: skill.maxLevel,
              ...summarizeLevel(skill, skill.maxLevel, effects),
            }
          : undefined,
      requiredWeaponGrade: skill.requiredWeaponGrade || undefined,
      requiredGearTier: skill.requiredGearTier || undefined,
    };
  });
}
