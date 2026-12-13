import type {
  PVPFormationStudentItem,
  PVPFormationStudentRecord,
} from "@/app/[locale]/pvp/_lib/types";
import type { LayoutStudent } from "@/lib/data/layout-students";

export const STRIKER_SLOTS = 4;

export function emptyTeam(): PVPFormationStudentItem[] {
  return [
    {},
    {},
    {},
    {},
    {},
    {},
  ];
}

// Slots only move within their row: strikers stay strikers, specials specials
export function moveSlot(
  team: PVPFormationStudentItem[],
  from: number,
  to: number,
): PVPFormationStudentItem[] {
  if (
    from === to ||
    from < STRIKER_SLOTS !== to < STRIKER_SLOTS ||
    from < 0 ||
    to < 0 ||
    from >= team.length ||
    to >= team.length
  ) {
    return team;
  }

  const updated = [
    ...team,
  ];

  const [item] = updated.splice(from, 1);

  updated.splice(to, 0, item);

  return updated;
}

export function toFormationItem(
  record: PVPFormationStudentRecord,
  studentMap: Record<string, LayoutStudent>,
): PVPFormationStudentItem {
  return {
    student: record.studentId ? studentMap[record.studentId] : undefined,
    level: record.level,
    starLevel: record.starLevel,
    ueLevel: record.ueLevel,
  };
}

export function toFormationRecord(
  item: PVPFormationStudentItem,
): PVPFormationStudentRecord {
  return {
    studentId: item.student?.id,
    level: item.level,
    starLevel: item.starLevel,
    ueLevel: item.ueLevel,
  };
}
