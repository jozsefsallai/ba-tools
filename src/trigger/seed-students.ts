import { logger, type Task, task } from "@trigger.dev/sdk";
import { db } from "../lib/db";
import type { SkillType } from "../lib/db/client";
import {
  namesFromOverrides,
  type StudentNames,
  searchTagsFromOverrides,
  studentFields,
} from "../lib/game-data/students.server";
import {
  fetchStudentsData,
  fetchStudentsDataJP,
  fetchStudentsDataKR,
  fetchStudentsDataTH,
  fetchStudentsDataTW,
  type RawEffect,
  type RawExSkill,
  type RawPassiveSkill,
  type RawStudentData,
  type RawStudentSkillsData,
  type SeedStudentInput,
  type StudentLocale,
} from "./lib/common";
import { type SeedStudentsPayload, seedStudentsPayload } from "./schemas";

const KNOCKBACK_RE = /<kb:(\d+)>/g;
const BUFFNAME_RE = /<([bcds])*:([a-zA-Z0-9_]+)>/g;
const PARAMS_RE = /<\?(\d)+>/g;

const BASE_VARIANT_OVERRIDES: Record<string, string> = {
  shunling_swimsuit: "shun",
};

// Names SchaleDB gets wrong or leaves ambiguous, by locale. The Thai client
// names roles in English.
const NAME_FIXES: Record<
  StudentLocale,
  {
    dealer: string;
    tank: string;
    shunlingSwimsuit: string;
  }
> = {
  en: {
    dealer: "Dealer",
    tank: "Tank",
    shunlingSwimsuit: "Shunling (Swimsuit)",
  },
  jp: {
    dealer: "アタッカー",
    tank: "タンク",
    shunlingSwimsuit: "シュエリン（水着）",
  },
  kr: {
    dealer: "딜러",
    tank: "탱커",
    shunlingSwimsuit: "슈에링(수영복)",
  },
  tw: {
    dealer: "輸出",
    tank: "坦克",
    shunlingSwimsuit: "小旬（泳裝）",
  },
  th: {
    dealer: "Dealer",
    tank: "Tanker",
    shunlingSwimsuit: "ชุนหลิง (ชุดว่ายน้ำ)",
  },
};

type StudentNameSource = Pick<RawStudentData, "PathName" | "Name">;

type SchaleDbLocales = {
  jp: Record<string, RawStudentData>;
  kr: Record<string, RawStudentData>;
  tw: Record<string, RawStudentData>;
  th: Record<string, RawStudentData>;
};

function kindToLocalizeKey(kind: string): string {
  switch (kind) {
    case "b":
      return "Buff";
    case "c":
      return "CC";
    case "d":
      return "Debuff";
    case "s":
      return "Special";
    default:
      throw new Error(`Unknown buff kind: ${kind}`);
  }
}

function levelNote(firstValueIndex: number) {
  return firstValueIndex < 4
    ? `(level ${firstValueIndex + 1} and above)`
    : `(level ${firstValueIndex + 1})`;
}

function serializeSkillDescription(
  template: string,
  params: Array<string[]>,
  effects: RawEffect[] = [],
): string {
  let output = template
    .split("<b>")
    .join("**")
    .split("</b>")
    .join("**")
    .split("<i>")
    .join("*")
    .split("</i>")
    .join("*")
    .split(/<br\s?\/?>/g)
    .join("\n");

  output = output.replace(KNOCKBACK_RE, (_, val) => {
    const knockbackEffect = effects.filter((e) => e.Type === "Knockback")[
      val - 1
    ];

    if (!knockbackEffect) {
      return `**${val}**`;
    }

    const lowerBound = knockbackEffect.Scale[0];
    const upperBound = knockbackEffect.Scale[knockbackEffect.Scale.length - 1];

    return lowerBound === upperBound
      ? `**${lowerBound * 2} units**`
      : `**${lowerBound * 2}~${upperBound * 2} units**`;
  });

  output = output.replace(PARAMS_RE, (_, idx) => {
    const paramValue = params[Number.parseInt(idx, 10) - 1];

    const lowerBound = paramValue.find(
      (v) => typeof v !== "undefined" && v !== null,
    );

    const upperBound = paramValue[paramValue.length - 1];

    if (lowerBound === "") {
      const firstValueIndex = paramValue.findIndex(
        (v) => typeof v !== "undefined" && v !== null && v !== "",
      );

      return ` **${upperBound.trim()} ${levelNote(firstValueIndex)}**`;
    }

    return lowerBound === upperBound
      ? `**${lowerBound}**`
      : `**${lowerBound}~${upperBound}**`;
  });

  // TODO: make the descriptions localizable
  output = output.replace(BUFFNAME_RE, (_, kind, name) => {
    return `buffName.${kindToLocalizeKey(kind)}_${name}`;
  });

  return output;
}

function serializeCost(cost?: number[]): string | null {
  if (!cost) {
    return null;
  }

  const uniqueCosts = Array.from(new Set(cost))
    .filter((v) => typeof v !== "undefined" && v !== null)
    .sort()
    .map((v) => v.toString());

  if (uniqueCosts.length === 0) {
    return null;
  }

  if (uniqueCosts.length === 1) {
    return uniqueCosts[0];
  }

  const min = uniqueCosts[0];
  const max = uniqueCosts[uniqueCosts.length - 1];

  return `${min}~${max}`;
}

function toSkillRow(
  studentId: string,
  skill: RawExSkill | RawPassiveSkill,
  type: SkillType,
  cost: string | null,
) {
  return {
    name: skill.Name,
    description: serializeSkillDescription(
      skill.Desc,
      skill.Parameters,
      skill.Effects,
    ),
    type,
    cost,
    studentId,
  };
}

async function seedSkills(studentId: string, skillData: RawStudentSkillsData) {
  const { Ex, Public, Passive, ExtraPassive } = skillData;

  await db.skill.createMany({
    data: [
      toSkillRow(studentId, Ex, "EX", serializeCost(Ex.Cost)),
      ...(Ex.ExtraSkills ?? []).map((extraSkill) =>
        toSkillRow(studentId, extraSkill, "EX", serializeCost(extraSkill.Cost)),
      ),
      toSkillRow(studentId, Public, "Basic", null),
      toSkillRow(studentId, Passive, "Enhanced", null),
      toSkillRow(studentId, ExtraPassive, "Sub", null),
    ],
  });
}

function sortAltsLast(isAlt: (student: SeedStudentInput) => boolean) {
  return (a: SeedStudentInput, b: SeedStudentInput) =>
    Number(isAlt(a)) - Number(isAlt(b));
}

function findBaseVariantId(
  alt: SeedStudentInput,
  students: SeedStudentInput[],
  isAlt: (student: SeedStudentInput) => boolean,
): string | null {
  const override = BASE_VARIANT_OVERRIDES[alt.PathName];

  if (override) {
    return override;
  }

  let base: string | null = null;

  for (const student of students) {
    if (
      !isAlt(student) &&
      alt.PathName.startsWith(`${student.PathName}_`) &&
      student.PathName.length > (base?.length ?? 0)
    ) {
      base = student.PathName;
    }
  }

  return base;
}

function getStudentName(
  student: StudentNameSource | undefined,
  locale: StudentLocale,
): string {
  if (!student) {
    return "";
  }

  const fixes = NAME_FIXES[locale];

  switch (student.PathName) {
    case "hoshino_battle_dealer":
      return `${student.Name} / ${fixes.dealer}`;

    case "hoshino_battle_tank":
      return `${student.Name} / ${fixes.tank}`;

    case "shunling_swimsuit":
      return fixes.shunlingSwimsuit;

    default:
      return student.Name;
  }
}

function namesFromSchaleDb(
  data: SeedStudentInput,
  locales: SchaleDbLocales,
): StudentNames {
  const jp = locales.jp[data.Id];
  const kr = locales.kr[data.Id];
  const tw = locales.tw[data.Id];
  const th = locales.th[data.Id];

  return {
    name: getStudentName(data, "en"),
    firstName: data.PersonalName,
    lastName: data.FamilyName,
    nameJP: getStudentName(jp, "jp"),
    firstNameJP: jp?.PersonalName ?? "",
    lastNameJP: jp?.FamilyName ?? "",
    nameKR: getStudentName(kr, "kr"),
    firstNameKR: kr?.PersonalName ?? "",
    lastNameKR: kr?.FamilyName ?? "",
    nameTW: getStudentName(tw, "tw"),
    firstNameTW: tw?.PersonalName ?? "",
    lastNameTW: tw?.FamilyName ?? "",
    nameTH: getStudentName(th, "th"),
    firstNameTH: th?.PersonalName ?? "",
    lastNameTH: th?.FamilyName ?? "",
  };
}

function searchTagsFromSchaleDb(
  data: SeedStudentInput,
  locales: SchaleDbLocales,
): string[] {
  const tags = new Set<string>(data.SearchTags);

  for (const localized of [
    locales.jp[data.Id],
    locales.kr[data.Id],
    locales.tw[data.Id],
    locales.th[data.Id],
  ]) {
    if (!localized) {
      continue;
    }

    tags.add(localized.Name);

    for (const tag of localized.SearchTags) {
      tags.add(tag);
    }
  }

  return Array.from(tags);
}

async function seedStudents(provided?: SeedStudentInput[]) {
  const locales: SchaleDbLocales | null = provided
    ? null
    : {
        jp: await fetchStudentsDataJP(),
        kr: await fetchStudentsDataKR(),
        tw: await fetchStudentsDataTW(),
        th: await fetchStudentsDataTH(),
      };

  function isAlt(student: SeedStudentInput) {
    return provided
      ? Boolean(student.baseVariantId)
      : student.Name.includes("(");
  }

  const rawStudents: SeedStudentInput[] = [
    ...(provided ?? Object.values(await fetchStudentsData())),
  ].sort(sortAltsLast(isAlt));

  function baseVariantIdOf(data: SeedStudentInput) {
    if (provided) {
      return data.baseVariantId ?? null;
    }

    return isAlt(data) ? findBaseVariantId(data, rawStudents, isAlt) : null;
  }

  for (const data of rawStudents) {
    const baseVariantId = baseVariantIdOf(data);

    const names = locales
      ? namesFromSchaleDb(data, locales)
      : namesFromOverrides(data);

    const searchTags = locales
      ? searchTagsFromSchaleDb(data, locales)
      : searchTagsFromOverrides(data);

    const fields = studentFields(data, names, searchTags);

    const existing = await db.student.findUnique({
      where: {
        id: data.PathName,
      },
    });

    const student = existing
      ? await db.student.update({
          where: {
            id: data.PathName,
          },
          data:
            provided && baseVariantId
              ? {
                  ...fields,
                  baseVariantId,
                }
              : fields,
        })
      : await db.student.create({
          data: {
            id: data.PathName,
            ...fields,
            baseVariantId,
          },
        });

    if (!provided) {
      if (!data.Skills) {
        throw new Error(`SchaleDB student ${data.PathName} has no skills`);
      }

      await db.skill.deleteMany({
        where: {
          studentId: student.id,
        },
      });

      await seedSkills(student.id, data.Skills);
    }

    logger.info(`Seeded student: ${student.name}`);
  }
}

export const seedStudentsTask: Task<
  "seed-students",
  SeedStudentsPayload | undefined,
  void
> = task({
  id: "seed-students",
  run: async (payload) => {
    const { students } = seedStudentsPayload.parse(payload ?? {});

    await seedStudents(students as SeedStudentInput[] | undefined);
    logger.info("All students seeded successfully.");
  },
});
