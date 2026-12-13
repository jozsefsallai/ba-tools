import type { LayoutStudent } from "@/lib/data/layout-students";
import type { Doc } from "~convex/dataModel";

export const ROSTER_STUDENTS_SORT_OPTIONS = [
  "default",
  "nameAsc",
  "nameDesc",
  "levelAsc",
  "levelDesc",
  "relationshipRankAsc",
  "relationshipRankDesc",
  "atkTalentAsc",
  "atkTalentDesc",
  "hpTalentAsc",
  "hpTalentDesc",
  "healTalentAsc",
  "healTalentDesc",
] as const;

export type RosterStudentData = Doc<"roster">["students"][number] & {
  student: LayoutStudent;
};

export type RosterStudentsSortOption =
  (typeof ROSTER_STUDENTS_SORT_OPTIONS)[number];
