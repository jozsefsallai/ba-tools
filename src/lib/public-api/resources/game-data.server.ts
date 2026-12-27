import "server-only";

import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { getBondRanks, MAX_BOND_RANK } from "@/lib/bond/progress";
import {
  colorEnum,
  resolveAttackType,
  resolveDefenseType,
} from "@/lib/combat-colors";
import { getStudentEngrave as getEngrave } from "@/lib/data/engrave.server";
import { getGift as findGift, searchGifts } from "@/lib/data/gifts.server";
import { getSkillEffectFilterOptions } from "@/lib/data/student-skill-effects.server";
import { getStudentSkills as getSkills } from "@/lib/data/student-skills.server";
import {
  getStudentDetails,
  searchStudents,
  studentMediaUrls,
} from "@/lib/data/students.server";
import { getCachedGameBanners } from "@/lib/game-banners.server";
import { ApiError } from "@/lib/public-api/response";
import { notFound } from "@/lib/public-api/route";
import { ROADMAP_ITEM_KINDS } from "@/lib/roadmap/constants";
import { getCachedRoadmapItems } from "@/lib/roadmap/roadmap.server";
import {
  createSkillEffectMatcher,
  findSkillEffectConditionProblems,
  getSkillEffectName,
  parseSkillEffectConditions,
  SKILL_EFFECT_FILTER_CATEGORIES,
} from "@/lib/skills/skill-effect-filter";
import { resolveStudentIdentifier } from "@/lib/student-resolve.server";
import { buildItemIconUrl } from "@/lib/url";
import {
  AttackType,
  Club,
  CombatClass,
  CombatRole,
  DefenseType,
  School,
  WeaponType,
} from "~prisma";

const localeInput = z
  .enum([
    "en",
    "ja",
  ])
  .default("en");

export const studentSearchSchema = z.object({
  q: z.string().optional().describe("Fuzzy name or search-tag query."),
  school: z.enum(School).optional(),
  club: z.enum(Club).optional(),
  attackType: colorEnum(Object.values(AttackType)).optional(),
  defenseType: colorEnum(Object.values(DefenseType)).optional(),
  combatClass: z.enum(CombatClass).optional(),
  combatRole: z.enum(CombatRole).optional(),
  weaponType: z.enum(WeaponType).optional(),
  rarity: z.coerce
    .number()
    .int()
    .min(1)
    .max(3)
    .optional()
    .describe("Base star rarity, 1-3."),
  skillEffects: z
    .string()
    .optional()
    .describe(
      "Students whose skills have these effects. Conditions are separated by `,` and all have to be met; a condition's alternatives are separated by `|` and any of them will do. An alternative is `effects.slots.targets`: effect ids from `list_skill_effects` (or a whole category: `Buff`, `Debuff`, `CrowdControl`, `Heal`; `Damage` is damage dealing) joined by `~`, any of which will do; then optionally the skills it has to be on (`EX`, `Basic`, `BasicPlus` for the bond gear upgrade, `Enhanced`, `EnhancedPlus` for the Exclusive Weapon ★2 upgrade, `Sub`) and who it has to reach (`Self`, `Single`, `Area`, `Special`, `Striker`; only buffs and heals take `Self`, `Special` and `Striker`), each joined by `-`. Leave a part empty for any. Example: `CrowdControl.EX,Buff_StatChange_AttackPower..Special|Heal.Sub.Striker` = a crowd control effect on the EX skill, and either an ATK buff on Special students or a heal on Strikers from the passive skill. Targets are read from the skill descriptions, so effects that couldn't be placed only match with no target given.",
    ),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(500)
    .default(500)
    .describe("Maximum number of students to return."),
});

async function skillEffectOptionsById(locale: string) {
  const options = await getSkillEffectFilterOptions(locale);

  return new Map(
    options.map((option) => [
      option.id,
      option,
    ]),
  );
}

async function studentsWithSkillEffects(value: string) {
  const options = await skillEffectOptionsById("en");
  const problems = findSkillEffectConditionProblems(value, options);

  if (problems.length > 0) {
    throw new ApiError(
      "INVALID_REQUEST",
      "Invalid skill effect conditions.",
      problems.map((message) => ({
        path: "skillEffects",
        message,
      })),
    );
  }

  const matches = createSkillEffectMatcher(
    parseSkillEffectConditions(value, options),
    options,
  );

  const studentIds = new Set(
    [
      ...options.values(),
    ].flatMap((option) => Object.keys(option.students)),
  );

  return [
    ...studentIds,
  ].filter((id) => matches?.(id) ?? true);
}

export async function listStudents({
  q,
  attackType,
  defenseType,
  skillEffects,
  ...filters
}: z.infer<typeof studentSearchSchema>) {
  const students = await searchStudents({
    query: q,
    ...filters,
    ids: skillEffects
      ? await studentsWithSkillEffects(skillEffects)
      : undefined,
    attackType: attackType && resolveAttackType(attackType),
    defenseType: defenseType && resolveDefenseType(defenseType),
  });

  return students.map((student) => ({
    ...student,
    ...studentMediaUrls(student.id),
  }));
}

export const skillEffectListSchema = z.object({
  locale: localeInput.describe("Language of the effect names."),
  category: z
    .enum(SKILL_EFFECT_FILTER_CATEGORIES)
    .optional()
    .describe("Only effects of this category."),
});

export async function listSkillEffects({
  locale,
  category,
}: z.infer<typeof skillEffectListSchema>) {
  const [options, t] = await Promise.all([
    getSkillEffectFilterOptions(locale),
    getTranslations({
      locale,
    }),
  ]);

  return options
    .filter((option) => !category || option.category === category)
    .map((option) => ({
      id: option.id,
      category: option.category,
      name: getSkillEffectName(option, (key) => (t.has(key) ? t(key) : null)),
      iconUrl: option.iconUrl,
      studentCount: Object.keys(option.students).length,
    }));
}

export async function getStudent(identifier: string) {
  const student = await getStudentDetails(identifier);

  if (!student) {
    throw notFound("Student not found.");
  }

  return {
    ...student,
    ...studentMediaUrls(student.id),
  };
}

export const studentSkillsSchema = z.object({
  locale: localeInput.describe("Language of the skill text."),
});

export async function getStudentSkills(
  identifier: string,
  { locale }: z.infer<typeof studentSkillsSchema>,
) {
  const resolved = await resolveStudentIdentifier(identifier);

  if (!resolved) {
    throw notFound("Student not found.");
  }

  return await getSkills(resolved.id, locale);
}

export async function getStudentEngrave(identifier: string) {
  const resolved = await resolveStudentIdentifier(identifier);

  if (!resolved) {
    throw notFound("Student not found.");
  }

  const engrave = await getEngrave(resolved.id);

  if (!engrave) {
    throw notFound("This student doesn't have Mindscape Bloom.");
  }

  return engrave;
}

export const giftSearchSchema = z.object({
  q: z.string().optional().describe("Matches the English or Japanese name."),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(500)
    .optional()
    .describe("Maximum number of gifts to return."),
});

export async function listGifts({
  q,
  limit,
}: z.infer<typeof giftSearchSchema>) {
  const gifts = await searchGifts({
    query: q,
    limit,
  });

  return gifts.map((gift) => ({
    ...gift,
    iconUrl: buildItemIconUrl(gift.iconName),
  }));
}

export async function getGift(id: string | number) {
  const giftId = Number(id);
  const gift = Number.isSafeInteger(giftId) ? await findGift(giftId) : null;

  if (!gift) {
    throw notFound("Gift not found.");
  }

  return {
    ...gift,
    iconUrl: buildItemIconUrl(gift.iconName),
  };
}

const bondRank = z.coerce.number().int().min(1).max(MAX_BOND_RANK).optional();

export const bondRanksSchema = z.object({
  from: bondRank.describe("First rank to return (1-100)."),
  to: bondRank.describe("Last rank to return (1-100)."),
});

export function listBondRanks({
  from = 1,
  to = MAX_BOND_RANK,
}: z.infer<typeof bondRanksSchema>) {
  return getBondRanks().filter(({ rank }) => rank >= from && rank <= to);
}

export async function listBanners() {
  return await getCachedGameBanners();
}

const roadmapDate = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Must be an ISO date.");

export const roadmapSchema = z.object({
  categories: z
    .array(z.enum(ROADMAP_ITEM_KINDS))
    .optional()
    .describe(
      "Only these kinds of items: `banner` (recruitment), `raid` (Total Assault, Grand Assault, Joint Firing Drill, Allied Operation), `frr` (Final Restriction Release), `event`, `story`, `bonus` (bonus reward campaigns), `workLog`, `battlePass` or `etc`. All of them when left out.",
    ),
  from: roadmapDate
    .optional()
    .describe(
      "ISO date or date-time; only items still running at or after it. Use the current time for current and upcoming content.",
    ),
  to: roadmapDate
    .optional()
    .describe("ISO date or date-time; only items starting at or before it."),
});

export async function getRoadmap({
  categories,
  from,
  to,
}: z.infer<typeof roadmapSchema> = {}) {
  const items = await getCachedRoadmapItems();
  const fromTime = from ? new Date(from).getTime() : undefined;
  const toTime = to ? new Date(to).getTime() : undefined;

  return items.filter(
    (item) =>
      (!categories || (categories as string[]).includes(item.kind)) &&
      (fromTime === undefined ||
        new Date(item.endDate).getTime() >= fromTime) &&
      (toTime === undefined || new Date(item.startDate).getTime() <= toTime),
  );
}
