import {
  compareRosterItem,
  type RosterItem,
  savedRosterItems,
} from "@/app/[locale]/rosters/_lib/roster-items";
import type { LayoutStudent } from "@/lib/data/layout-students";
import type { Doc } from "~convex/dataModel";

type Roster = Doc<"roster">;

export type RosterDraft = Pick<
  Roster,
  "visibility" | "accountLevel" | "gameServer" | "friendCode"
> & {
  name: string;
  introduction: string;
  studentRep: LayoutStudent | null;
  items: RosterItem[];
};

export type RosterProfile = Omit<RosterDraft, "items">;

export function toRosterDraft(
  roster: Roster,
  students: LayoutStudent[],
): RosterDraft {
  return {
    name: roster.name ?? "",
    introduction: roster.introduction ?? "",
    visibility: roster.visibility,
    accountLevel: roster.accountLevel,
    gameServer: roster.gameServer,
    friendCode: roster.friendCode,
    studentRep: students.find(({ id }) => id === roster.studentRepId) ?? null,
    items: savedRosterItems(roster.students, students),
  };
}

export function withRosterIdentity(
  draft: RosterDraft,
  roster: Roster,
  students: LayoutStudent[],
): RosterDraft {
  const { name, gameServer, friendCode, studentRep } = toRosterDraft(
    roster,
    students,
  );

  return {
    ...draft,
    name,
    gameServer,
    friendCode,
    studentRep,
  };
}

export function hasSameProfile(a: RosterProfile, b: RosterProfile) {
  return (
    a.name === b.name &&
    a.introduction === b.introduction &&
    a.visibility === b.visibility &&
    a.accountLevel === b.accountLevel &&
    a.gameServer === b.gameServer &&
    a.friendCode === b.friendCode &&
    a.studentRep?.id === b.studentRep?.id
  );
}

export function hasSameItems(a: RosterItem[], b: RosterItem[]) {
  return (
    a === b ||
    (a.length === b.length &&
      a.every((item, index) => compareRosterItem(item, b[index])))
  );
}

export function countChangedStudents(
  items: RosterItem[],
  savedItems: RosterItem[],
) {
  const saved = new Map(
    savedItems.map((item) => [
      item.student.id,
      item,
    ]),
  );

  let changed = 0;

  for (const item of items) {
    const before = saved.get(item.student.id);

    if (!before || !compareRosterItem(before, item)) {
      changed++;
    }

    saved.delete(item.student.id);
  }

  const removed = saved.size;

  return changed + removed;
}
