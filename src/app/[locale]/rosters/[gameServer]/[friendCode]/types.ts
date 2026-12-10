import type { LayoutStudent } from "@/lib/data/layout-students";
import type { Doc } from "~convex/dataModel";

export type RosterStudentData = Doc<"roster">["students"][number] & {
  student: LayoutStudent;
};

export type RosterStudentsSortOption =
  | "default"
  | "nameAsc"
  | "nameDesc"
  | "levelAsc"
  | "levelDesc"
  | "relationshipRankAsc"
  | "relationshipRankDesc"
  | "atkTalentAsc"
  | "atkTalentDesc"
  | "hpTalentAsc"
  | "hpTalentDesc"
  | "healTalentAsc"
  | "healTalentDesc";
