import type { NewStudent } from "@/lib/game-data/contract";
import {
  type AllStudentNames,
  createStudent,
  diffStudent,
  type NewStudentDetails,
  STUDENT_LOCALES,
  type StudentUpdate,
  studentNames,
  unknownEnumValues,
  updateStudent,
} from "@/lib/game-data/students.server";
import type { NameOverride } from "@/trigger/lib/common";
import type { Student } from "~prisma";
import { diffRow, fullSyncReason, releasedOn, serversOf } from "./diff";
import type {
  ApplyResult,
  PlannedStep,
  UpdateChange,
  UpdateStudent,
} from "./types";

export const STUDENTS_STEP = {
  id: "students",
  title: "Students",
};

export const LOCALE_NAMES = {
  en: "English",
  jp: "Japanese",
  kr: "Korean",
  tw: "Traditional Chinese",
  th: "Thai",
} as const satisfies Record<(typeof STUDENT_LOCALES)[number], string>;

// The parenthesized part of an alt's name, with either kind of parentheses and
// the space before it: ` (Swimsuit)`, `（水着）`
const SUFFIX_RE = /\s*[(（][^()（）]*[)）]$/;

const STUDENT_ID_RE = /^[a-z0-9_]+$/;

const EMPTY_NAMES: AllStudentNames = {
  en: {
    name: "",
    firstName: "",
    lastName: "",
  },
  jp: {
    name: "",
    firstName: "",
    lastName: "",
  },
  kr: {
    name: "",
    firstName: "",
    lastName: "",
  },
  tw: {
    name: "",
    firstName: "",
    lastName: "",
  },
  th: {
    name: "",
    firstName: "",
    lastName: "",
  },
};

const GLOBAL_FIELD_RE =
  /Global$|^(name|firstName|lastName)(TW|TH)?$|^(age|birthday|introduction|hobbies|illustrator|designer)$/;

/** What a new student can be a variant of: a row, or a new student before it. */
export type KnownStudent = {
  id: string;
  baseVariantId: string | null;
  names: AllStudentNames;
};

export type DetailedStudent = {
  data: NewStudent;
  details: NewStudentDetails;
};

export type StudentsPlan = {
  newStudents: NewStudent[];
  updates: StudentUpdate[];
  problems: string[];
};

type StudentUpdates = {
  newStudents: DetailedStudent[];
  updates: StudentUpdate[];
};

function nameSuffix(name: string) {
  return name.match(SUFFIX_RE)?.[0] ?? "";
}

export function toKnown(student: Student): KnownStudent {
  return {
    id: student.id,
    baseVariantId: student.baseVariantId,
    names: studentNames(student),
  };
}

export function planStudents(
  gameStudents: NewStudent[],
  students: Student[],
): StudentsPlan {
  const byCharacterId = new Map(
    students.map((student) => [
      student.schaleDbId,
      student,
    ]),
  );

  const byDevName = new Map(
    students.map((student) => [
      student.devName.toLowerCase(),
      student,
    ]),
  );

  const newStudents: NewStudent[] = [];
  const updates: StudentUpdate[] = [];
  const problems: string[] = [];

  for (const data of gameStudents) {
    const unknown = unknownEnumValues(data);

    if (unknown.length > 0) {
      problems.push(
        `${data.Name} (${data.DevName}) can't be saved until prisma/schema.prisma has ${unknown.join(" and ")} (see docs/agents/game-data.md)`,
      );

      continue;
    }

    const student =
      byCharacterId.get(data.Id) ?? byDevName.get(data.DevName.toLowerCase());

    if (!student) {
      newStudents.push(data);
      continue;
    }

    const update = diffStudent(student, data);

    if (update.changes.length > 0 || update.nameChanges.length > 0) {
      updates.push(update);
    }
  }

  // An alt's base student can be as new as the alt
  newStudents.sort(
    (a, b) => Number(!!nameSuffix(a.Name)) - Number(!!nameSuffix(b.Name)),
  );

  return {
    newStudents,
    updates,
    problems,
  };
}

export function suggestBase(data: NewStudent, known: KnownStudent[]) {
  return known.find(
    (student) =>
      !student.baseVariantId &&
      student.names.jp.firstName === data.PersonalName &&
      student.names.jp.lastName === data.FamilyName,
  );
}

/** The newest student with the same kind of alt: another `（水着）`. */
function findSibling(data: NewStudent, known: KnownStudent[]) {
  const suffix = nameSuffix(data.Name);

  return known.findLast(
    (student) =>
      suffix !== "" &&
      student.baseVariantId !== null &&
      student.id.startsWith(`${student.baseVariantId}_`) &&
      nameSuffix(student.names.jp.name) === suffix &&
      student.names.tw.name !== student.names.jp.name,
  );
}

/**
 * The names to offer: the game's where it has them, otherwise the base
 * student's, with the suffix other alts of the kind have in that language.
 */
export function suggestNames(
  data: NewStudent,
  base: KnownStudent | undefined,
  known: KnownStudent[],
): AllStudentNames {
  const sibling = findSibling(data, known);

  const names = {
    ...EMPTY_NAMES,
  };

  for (const locale of STUDENT_LOCALES) {
    const official = data.__nameOverrides[locale];

    if (official?.name) {
      names[locale] = official;
      continue;
    }

    if (base) {
      const suffix = sibling ? nameSuffix(sibling.names[locale].name) : "";

      names[locale] = {
        ...base.names[locale],
        name: suffix ? `${base.names[locale].name}${suffix}` : "",
      };
    }
  }

  return names;
}

function slug(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function suggestId(
  data: NewStudent,
  base: KnownStudent | undefined,
  names: AllStudentNames,
  known: KnownStudent[],
) {
  const id = base
    ? `${base.id}_${altSlug(data, names, known)}`
    : slug(names.en.name);

  const isUsable =
    STUDENT_ID_RE.test(id) &&
    !id.endsWith("_") &&
    !known.some((student) => student.id === id);

  return isUsable ? id : data.PathName;
}

function altSlug(
  data: NewStudent,
  names: AllStudentNames,
  known: KnownStudent[],
) {
  const sibling = findSibling(data, known);

  return sibling?.baseVariantId
    ? sibling.id.slice(sibling.baseVariantId.length + 1)
    : slug(nameSuffix(names.en.name));
}

export function toKnownStudent({ details }: DetailedStudent): KnownStudent {
  return {
    id: details.id,
    baseVariantId: details.baseVariantId,
    names: details.names,
  };
}

/** Fills in what a person would have to enter, as far as it can be told. */
export function suggestDetails(
  data: NewStudent,
  known: KnownStudent[],
): NewStudentDetails {
  const base = suggestBase(data, known);
  const names = suggestNames(data, base, known);

  return {
    id: suggestId(data, base, names, known),
    baseVariantId: base?.id ?? null,
    names,
  };
}

/** Drafts for listing the new students without asking. */
export function draftNewStudents(
  newStudents: NewStudent[],
  students: Student[],
): DetailedStudent[] {
  const known = students.map(toKnown);

  return newStudents.map((data) => {
    const student = {
      data,
      details: suggestDetails(data, known),
    };

    known.push(toKnownStudent(student));

    return student;
  });
}

export function checkBase(value: string, known: KnownStudent[]) {
  if (!value) {
    return null;
  }

  const student = known.find(({ id }) => id === value);

  if (!student) {
    return `There's no student with the ID "${value}".`;
  }

  return student.baseVariantId
    ? `${value} is an alt of ${student.baseVariantId}.`
    : null;
}

export function checkStudentId(value: string, known: KnownStudent[]) {
  if (!STUDENT_ID_RE.test(value)) {
    return "Use lowercase letters, digits and underscores.";
  }

  return known.some((student) => student.id === value)
    ? `${value} is taken.`
    : null;
}

/** Not every student has a last name, but the other parts are needed. */
export function checkName(part: keyof NameOverride, value: string) {
  if (value || part === "lastName") {
    return null;
  }

  return part === "name"
    ? "A display name is needed."
    : "A first name is needed.";
}

function updateLabel({ student, isNewOnGlobal }: StudentUpdate) {
  const label = `${student.name} (${student.id})`;

  return isNewOnGlobal ? `${label}: released on Global` : label;
}

function updateDiffs({ changes, nameChanges }: StudentUpdate) {
  return [
    ...changes,
    ...nameChanges,
  ].flatMap(({ field, from, to }) =>
    diffRow(
      {
        [field]: from,
      },
      {
        [field]: to,
      },
    ),
  );
}

function updateServers({ changes, isNewOnGlobal }: StudentUpdate) {
  const fields = changes.map(({ field }) => field);

  return isNewOnGlobal
    ? ([
        "Global",
      ] as const)
    : serversOf(
        fields,
        fields.filter((field) => GLOBAL_FIELD_RE.test(field)),
      );
}

function studentChanges(
  newStudents: DetailedStudent[],
  updates: StudentUpdate[],
): UpdateChange[] {
  return [
    ...newStudents.map(({ data, details }) => ({
      kind: "new" as const,
      servers: releasedOn(data.IsReleased[1]),
      label: `${details.names.en.name || data.Name} (${data.DevName}, ID ${details.id}${details.baseVariantId ? `, alt of ${details.baseVariantId}` : ""})`,
    })),
    ...updates.map((update) => ({
      kind: "changed" as const,
      servers: [
        ...updateServers(update),
      ],
      label: updateLabel(update),
      diffs: updateDiffs(update),
    })),
  ];
}

export function toUpdateStudents(
  students: Student[],
  newStudents: DetailedStudent[],
): UpdateStudent[] {
  const lastOrder = students.reduce(
    (max, student) => Math.max(max, student.defaultOrder),
    0,
  );

  return [
    ...students.map((student) => ({
      pathName: student.id,
      devName: student.devName,
      characterId: student.schaleDbId,
      family: student.baseVariantId ?? student.id,
      firstNameJP: student.firstNameJP,
      order: student.defaultOrder,
      name: student.name,
      isNew: false,
    })),
    ...newStudents.map(({ data, details }, i) => ({
      pathName: details.id,
      devName: data.DevName,
      characterId: data.Id,
      family: details.baseVariantId ?? details.id,
      firstNameJP: details.names.jp.firstName,
      order: lastOrder + i + 1,
      name: details.names.en.name || data.Name,
      isNew: true,
    })),
  ];
}

async function applyStudents({
  newStudents,
  updates,
}: StudentUpdates): Promise<ApplyResult> {
  for (const { data, details } of newStudents) {
    await createStudent(data, details);
  }

  for (const update of updates) {
    await updateStudent(update);
  }

  return {
    summary: `${newStudents.length} added, ${updates.length} updated`,
    problems: [],
  };
}

export function studentsStep(
  { newStudents, updates }: StudentUpdates,
  total: number,
): PlannedStep {
  const changes = studentChanges(newStudents, updates);
  const reason = fullSyncReason(changes.length, total, "students");

  return {
    step: STUDENTS_STEP,
    plan: {
      changes,
      warnings: [],
      fullSync: reason
        ? {
            reason,
            fallback:
              newStudents.length > 0
                ? {
                    label: "only the new students",
                    apply: () =>
                      applyStudents({
                        newStudents,
                        updates: [],
                      }),
                  }
                : null,
          }
        : null,
      apply: () =>
        applyStudents({
          newStudents,
          updates,
        }),
    },
    error: null,
  };
}
