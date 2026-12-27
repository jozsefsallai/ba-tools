import type { StudentSkillView } from "@/lib/data/student-skills.server";

/** What EX skills go up to without Engrave (Mindscape Bloom). */
export const EX_SKILL_MAX_LEVEL = 5;

export const SKILL_MAX_LEVEL = 10;

export function regularMaxLevel({
  type,
  maxLevel,
}: Pick<StudentSkillView, "type" | "maxLevel">) {
  return type === "EX" ? Math.min(maxLevel, EX_SKILL_MAX_LEVEL) : maxLevel;
}
