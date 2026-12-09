import type { SkillEffectCategory } from "@/lib/db/client";

// The colors the game uses for each kind of effect.
export const SKILL_EFFECT_CATEGORY_TEXT: Record<SkillEffectCategory, string> = {
  Buff: "text-[#fd4e30]",
  Debuff: "text-[#409eed]",
  CrowdControl: "text-[#b069f6]",
  Heal: "text-emerald-600 dark:text-emerald-400",
  // #ffc631 is too light to read on the light theme.
  Special: "text-[#b88600] dark:text-[#ffc631]",
  Glossary: "text-foreground",
};

export const SKILL_EFFECT_CATEGORY_CHIP: Record<SkillEffectCategory, string> = {
  Buff: "border-[#fd4e30]/40 bg-[#fd4e30]/10",
  Debuff: "border-[#409eed]/40 bg-[#409eed]/10",
  CrowdControl: "border-[#b069f6]/40 bg-[#b069f6]/10",
  Heal: "border-emerald-500/40 bg-emerald-500/10",
  Special: "border-[#ffc631]/50 bg-[#ffc631]/10",
  Glossary: "",
};
