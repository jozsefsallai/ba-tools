import type { Student } from "~prisma";
import { Club, School } from "~prisma";
import {
  type NameOverride,
  type NameOverrides,
  type SeedStudentInput,
  StudentLimitedType,
  type StudentLocale,
} from "../../trigger/lib/common";
import { db } from "../db";
import type { NewStudent } from "./contract";

export const STUDENT_LOCALES = [
  "en",
  "jp",
  "kr",
  "tw",
  "th",
] as const satisfies readonly StudentLocale[];

// Locales whose official names come with a student's Global release
const GLOBAL_LOCALES = [
  "en",
  "tw",
  "th",
] as const satisfies readonly StudentLocale[];

const NAME_COLUMNS = {
  en: {
    name: "name",
    firstName: "firstName",
    lastName: "lastName",
  },
  jp: {
    name: "nameJP",
    firstName: "firstNameJP",
    lastName: "lastNameJP",
  },
  kr: {
    name: "nameKR",
    firstName: "firstNameKR",
    lastName: "lastNameKR",
  },
  tw: {
    name: "nameTW",
    firstName: "firstNameTW",
    lastName: "lastNameTW",
  },
  th: {
    name: "nameTH",
    firstName: "firstNameTH",
    lastName: "lastNameTH",
  },
} as const satisfies Record<
  StudentLocale,
  Record<keyof NameOverride, keyof Student>
>;

const NAME_PARTS = [
  "name",
  "firstName",
  "lastName",
] as const satisfies readonly (keyof NameOverride)[];

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const JP_AGE_RE = /^(\d+)歳$/;
const JP_BIRTHDAY_RE = /^(\d+)月(\d+)日$/;

const ORDINAL_SUFFIXES: Record<number, string> = {
  1: "st",
  2: "nd",
  3: "rd",
};

const EMPTY_NAME: NameOverride = {
  name: "",
  firstName: "",
  lastName: "",
};

export type StudentNames = Pick<
  Student,
  | "name"
  | "firstName"
  | "lastName"
  | "nameJP"
  | "firstNameJP"
  | "lastNameJP"
  | "nameKR"
  | "firstNameKR"
  | "lastNameKR"
  | "nameTW"
  | "firstNameTW"
  | "lastNameTW"
  | "nameTH"
  | "firstNameTH"
  | "lastNameTH"
>;

export type AllStudentNames = Record<StudentLocale, NameOverride>;

/** What a person decides about a student who isn't in the database yet. */
export type NewStudentDetails = {
  id: string;
  baseVariantId: string | null;
  names: AllStudentNames;
};

export type FieldChange = {
  field: keyof Student;
  from: unknown;
  to: unknown;
};

export type StudentUpdate = {
  student: Student;
  changes: FieldChange[];
  /** Official names that differ from the ones the student has. */
  nameChanges: FieldChange[];
  isNewOnGlobal: boolean;
};

function isLimited(type: StudentLimitedType) {
  return (
    type === StudentLimitedType.Limited || type === StudentLimitedType.Fest
  );
}

function combatFields(data: SeedStudentInput) {
  return {
    school: data.School,
    club: data.Club,
    memorobiLevel: data.MemoryLobby.length > 0 ? data.MemoryLobby[0] : 0,
    attackType: data.BulletType,
    defenseType: data.ArmorType,
    combatClass: data.SquadType,
    combatRole: data.TacticRole,
    combatPosition: data.Position,
    streetBattleAdaptation: data.StreetBattleAdaptation,
    outdoorBattleAdaptation: data.OutdoorBattleAdaptation,
    indoorBattleAdaptation: data.IndoorBattleAdaptation,
    usesCover: data.Cover,
    weaponType: data.WeaponType,
    rarity: data.StarGrade,
    equipment: data.Equipment,
    stability: data.StabilityPoint ?? 0,
    atkLevel1: data.AttackPower1 ?? 0,
    atkLevel100: data.AttackPower100 ?? 0,
    maxHPLevel1: data.MaxHP1 ?? 0,
    maxHPLevel100: data.MaxHP100 ?? 0,
    defLevel1: data.DefensePower1 ?? 0,
    defLevel100: data.DefensePower100 ?? 0,
    healLevel1: data.HealPower1 ?? 0,
    healLevel100: data.HealPower100 ?? 0,
    evasion: data.DodgePoint ?? 0,
    accuracy: data.AccuracyPoint ?? 0,
    crit: data.CriticalPoint ?? 0,
    critDamagePercent: data.CriticalDamageRate ?? 0,
    ammoCount: data.AmmoCount ?? 0,
    ammoCost: data.AmmoCost ?? 0,
    range: data.Range ?? 0,
    sightRange: data.SightPoint ?? 0,
    regenCost: data.RegenCost ?? 0,
  };
}

function profileFields(data: SeedStudentInput) {
  return {
    age: data.CharacterAge,
    birthday: data.Birthday,
    introduction: data.ProfileIntroduction,
    hobbies: data.Hobby,
    illustrator: data.Illustrator,
    designer: data.Designer,
  };
}

function releaseFields(data: SeedStudentInput) {
  return {
    isReleasedJP: data.IsReleased[0],
    isReleasedGlobal: data.IsReleased[1],
    isReleasedCN: data.IsReleased[2],
    isLimitedJP: isLimited(data.IsLimited[0]),
    isLimitedGlobal: isLimited(data.IsLimited[1]),
    isLimitedCN: isLimited(data.IsLimited[2]),
    isWelfareJP: data.IsLimited[0] === StudentLimitedType.Welfare,
    isWelfareGlobal: data.IsLimited[1] === StudentLimitedType.Welfare,
    isWelfareCN: data.IsLimited[2] === StudentLimitedType.Welfare,
    isFestJP: data.IsLimited[0] === StudentLimitedType.Fest,
    isFestGlobal: data.IsLimited[1] === StudentLimitedType.Fest,
    isFestCN: data.IsLimited[2] === StudentLimitedType.Fest,
    isArchiveJP: data.IsLimited[0] === StudentLimitedType.Archive,
    isArchiveGlobal: data.IsLimited[1] === StudentLimitedType.Archive,
    isArchiveCN: data.IsLimited[2] === StudentLimitedType.Archive,
    hasBondGearJP: data.Gear?.Released?.[0] ?? false,
    hasBondGearGlobal: data.Gear?.Released?.[1] ?? false,
    hasBondGearCN: data.Gear?.Released?.[2] ?? false,
  };
}

export function studentFields(
  data: SeedStudentInput,
  names: StudentNames,
  searchTags: string[],
) {
  return {
    devName: data.DevName,
    schaleDbId: data.Id,
    defaultOrder: data.DefaultOrder,
    ...names,
    ...combatFields(data),
    ...profileFields(data),
    ...releaseFields(data),
    voiceActor: data.CharacterVoice,
    height: data.CharHeightMetric,
    searchTags,
  };
}

export function namesFromOverrides(data: SeedStudentInput): StudentNames {
  const fallback: NameOverride = {
    name: data.Name,
    firstName: data.PersonalName,
    lastName: data.FamilyName,
  };

  const overrides = data.__nameOverrides ?? {};
  const en = overrides.en ?? fallback;
  const jp = overrides.jp ?? fallback;
  const kr = overrides.kr ?? EMPTY_NAME;
  const tw = overrides.tw ?? EMPTY_NAME;
  const th = overrides.th ?? EMPTY_NAME;

  return {
    name: en.name,
    firstName: en.firstName,
    lastName: en.lastName,
    nameJP: jp.name,
    firstNameJP: jp.firstName,
    lastNameJP: jp.lastName,
    nameKR: kr.name,
    firstNameKR: kr.firstName,
    lastNameKR: kr.lastName,
    nameTW: tw.name,
    firstNameTW: tw.firstName,
    lastNameTW: tw.lastName,
    nameTH: th.name,
    firstNameTH: th.firstName,
    lastNameTH: th.lastName,
  };
}

export function searchTagsFromOverrides(data: SeedStudentInput): string[] {
  const tags = new Set<string>(data.SearchTags);

  for (const override of Object.values(data.__nameOverrides ?? {})) {
    if (override.name) {
      tags.add(override.name);
    }
  }

  return Array.from(tags);
}

function ordinal(day: number) {
  const isTeen = day > 10 && day < 14;

  return `${day}${(!isTeen && ORDINAL_SUFFIXES[day % 10]) || "th"}`;
}

function englishAge(age: string) {
  return age.replace(JP_AGE_RE, "$1 years old");
}

function englishBirthday(birthday: string) {
  return birthday.replace(
    JP_BIRTHDAY_RE,
    (_, month, day) => `${MONTHS[Number(month) - 1]} ${ordinal(Number(day))}`,
  );
}

export function getAllStudents(): Promise<Student[]> {
  return db.student.findMany({
    orderBy: {
      defaultOrder: "asc",
    },
  });
}

/** Schools and clubs the database's enums don't have, which can't be saved. */
export function unknownEnumValues(data: NewStudent): string[] {
  return [
    ...(data.School in School
      ? []
      : [
          `School.${data.School}`,
        ]),
    ...(data.Club in Club
      ? []
      : [
          `Club.${data.Club}`,
        ]),
  ];
}

function diffFields(student: Student, fields: Partial<Student>): FieldChange[] {
  return (Object.keys(fields) as (keyof Student)[])
    .map((field) => ({
      field,
      from: student[field],
      to: fields[field],
    }))
    .filter(({ from, to }) => JSON.stringify(from) !== JSON.stringify(to));
}

function filled<T extends object>(fields: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== ""),
  ) as Partial<T>;
}

function globalNames(data: NewStudent): Partial<Student> {
  const names: Partial<Record<keyof Student, string>> = {};

  for (const locale of GLOBAL_LOCALES) {
    for (const part of NAME_PARTS) {
      names[NAME_COLUMNS[locale][part]] =
        data.__nameOverrides[locale]?.[part] ?? "";
    }
  }

  return filled(names) as Partial<Student>;
}

/** Fields that are filled in from the student's Global release. */
function globalReleaseFields(student: Student): Partial<Student> {
  return {
    isReleasedGlobal: true,
    isLimitedGlobal: student.isLimitedJP,
    isWelfareGlobal: student.isWelfareJP,
    isFestGlobal: student.isFestJP,
    isArchiveGlobal: student.isArchiveJP,
  };
}

/**
 * What the game files change about a student in the database. Names, voice actors,
 * heights and limited flags are only touched when the student comes out on Global:
 * some were corrected by hand, and the files don't tell archive students apart.
 */
export function diffStudent(student: Student, data: NewStudent): StudentUpdate {
  const isOnGlobal = data.IsReleased[1];
  const isNewOnGlobal = isOnGlobal && !student.isReleasedGlobal;

  const changes = diffFields(student, {
    ...combatFields(data),
    isReleasedJP: true,
    hasBondGearJP: student.hasBondGearJP || data.Gear?.Released?.[0],
    hasBondGearGlobal: student.hasBondGearGlobal || data.Gear?.Released?.[1],
    ...(isOnGlobal && filled(profileFields(data))),
    ...(isNewOnGlobal && globalReleaseFields(student)),
  });

  const names = isNewOnGlobal ? diffFields(student, globalNames(data)) : [];

  return {
    student,
    changes: [
      ...changes,
      ...names.filter(({ from }) => !from),
    ],
    nameChanges: names.filter(({ from }) => from),
    isNewOnGlobal,
  };
}

export async function updateStudent({
  student,
  changes,
}: Pick<StudentUpdate, "student" | "changes">) {
  const data = Object.fromEntries(
    changes.map(({ field, to }) => [
      field,
      to,
    ]),
  ) as Partial<Student>;

  const newNames = GLOBAL_LOCALES.flatMap(
    (locale) => data[NAME_COLUMNS[locale].name] ?? [],
  );

  await db.student.update({
    where: {
      id: student.id,
    },
    data: {
      ...data,
      ...(newNames.length > 0 && {
        searchTags: [
          ...new Set([
            ...student.searchTags,
            ...newNames,
          ]),
        ],
      }),
    },
  });
}

export async function createStudent(
  data: NewStudent,
  details: NewStudentDetails,
) {
  const [base, last] = await Promise.all([
    details.baseVariantId
      ? db.student.findUniqueOrThrow({
          where: {
            id: details.baseVariantId,
          },
        })
      : null,
    db.student.findFirst({
      orderBy: {
        defaultOrder: "desc",
      },
      select: {
        defaultOrder: true,
      },
    }),
  ]);

  const input: SeedStudentInput = {
    ...data,
    DefaultOrder: (last?.defaultOrder ?? 0) + 1,
    CharacterAge: englishAge(data.CharacterAge),
    Birthday: englishBirthday(data.Birthday),
    CharacterVoice: base?.voiceActor || data.CharacterVoice,
    __nameOverrides: details.names satisfies NameOverrides,
  };

  await db.student.create({
    data: {
      id: details.id,
      ...studentFields(
        input,
        namesFromOverrides(input),
        searchTagsFromOverrides(input),
      ),
      baseVariantId: details.baseVariantId,
    },
  });
}

/** A student's names by locale, from its columns. */
export function studentNames(student: StudentNames): AllStudentNames {
  function read(locale: StudentLocale): NameOverride {
    const columns = NAME_COLUMNS[locale];

    return {
      name: student[columns.name],
      firstName: student[columns.firstName],
      lastName: student[columns.lastName],
    };
  }

  return {
    en: read("en"),
    jp: read("jp"),
    kr: read("kr"),
    tw: read("tw"),
    th: read("th"),
  };
}
