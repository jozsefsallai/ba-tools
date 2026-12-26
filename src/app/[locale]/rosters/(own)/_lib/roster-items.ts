import type { RosterItem } from "@/app/[locale]/rosters/(own)/_components/roster-item-editor";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { ROSTER_EXCLUDED_DEV_NAME } from "@/lib/student-utils";
import type { StarLevel } from "@/lib/types";
import type { Doc } from "~convex/dataModel";

type SavedRosterStudent = Doc<"roster">["students"][number];

export function createRosterItem(
  student: LayoutStudent,
  savedItem?: SavedRosterStudent,
): RosterItem {
  return {
    student,
    starLevel: savedItem?.starLevel ?? (student.rarity as StarLevel),
    ueLevel: savedItem?.ueLevel ?? null,
    level: savedItem?.level ?? 1,
    relationshipRank: savedItem?.relationshipRank ?? 1,
    ex: savedItem?.ex ?? 1,
    basic: savedItem?.basic ?? 1,
    enhanced: savedItem?.enhanced ?? 1,
    sub: savedItem?.sub ?? 1,
    equipmentSlot1: savedItem?.equipmentSlot1 ?? 0,
    equipmentSlot2: savedItem?.equipmentSlot2 ?? 0,
    equipmentSlot3: savedItem?.equipmentSlot3 ?? 0,
    equipmentSlot4: savedItem?.equipmentSlot4 ?? 0,
    attackLevel: savedItem?.attackLevel ?? 0,
    hpLevel: savedItem?.hpLevel ?? 0,
    healLevel: savedItem?.healLevel ?? 0,
    featuredBorrowSlot: savedItem?.featuredBorrowSlot ?? null,
  };
}

export function savedRosterItems(
  saved: SavedRosterStudent[],
  students: LayoutStudent[],
): RosterItem[] {
  return saved.flatMap((item) => {
    const student = students.find((s) => s.id === item.studentId);

    if (!student || student.devName === ROSTER_EXCLUDED_DEV_NAME) {
      return [];
    }

    return [
      createRosterItem(student, item),
    ];
  });
}

export function toSavedRosterStudents(
  items: RosterItem[],
): SavedRosterStudent[] {
  return items.map((item) => ({
    studentId: item.student.id,
    starLevel: item.starLevel,
    ueLevel: item.ueLevel ?? undefined,
    level: item.level,
    relationshipRank: item.relationshipRank,
    ex: item.ex,
    basic: item.basic,
    enhanced: item.enhanced,
    sub: item.sub,
    equipmentSlot1: item.equipmentSlot1,
    equipmentSlot2: item.equipmentSlot2,
    equipmentSlot3: item.equipmentSlot3,
    equipmentSlot4: item.equipmentSlot4,
    attackLevel: item.attackLevel,
    hpLevel: item.hpLevel,
    healLevel: item.healLevel,
    featuredBorrowSlot: item.featuredBorrowSlot ?? undefined,
  }));
}

export function compareRosterItem(a: RosterItem, b: RosterItem): boolean {
  return (
    a.student.id === b.student.id &&
    a.starLevel === b.starLevel &&
    (a.ueLevel ?? null) === (b.ueLevel ?? null) &&
    a.level === b.level &&
    a.relationshipRank === b.relationshipRank &&
    a.ex === b.ex &&
    a.basic === b.basic &&
    a.enhanced === b.enhanced &&
    a.sub === b.sub &&
    a.equipmentSlot1 === b.equipmentSlot1 &&
    a.equipmentSlot2 === b.equipmentSlot2 &&
    a.equipmentSlot3 === b.equipmentSlot3 &&
    a.equipmentSlot4 === b.equipmentSlot4 &&
    a.attackLevel === b.attackLevel &&
    a.hpLevel === b.hpLevel &&
    a.healLevel === b.healLevel &&
    (a.featuredBorrowSlot ?? null) === (b.featuredBorrowSlot ?? null)
  );
}

/** Leaves the other students as they are, even ones the page doesn't know. */
export function updateSavedStudents(
  saved: SavedRosterStudent[],
  items: RosterItem[],
) {
  const updates = toSavedRosterStudents(items);

  const updated = new Map(
    updates.map((student) => [
      student.studentId,
      student,
    ]),
  );

  const known = new Set(saved.map(({ studentId }) => studentId));

  return [
    ...saved.map((student) => updated.get(student.studentId) ?? student),
    ...updates.filter(({ studentId }) => !known.has(studentId)),
  ];
}
