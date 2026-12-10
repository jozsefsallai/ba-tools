import type { LayoutStudent } from "@/lib/data/layout-students";
import type { Prisma } from "~prisma";

export const directoryStatsSelect = {
  id: true,
  streetBattleAdaptation: true,
  outdoorBattleAdaptation: true,
  indoorBattleAdaptation: true,
  stability: true,
  atkLevel1: true,
  atkLevel100: true,
  maxHPLevel1: true,
  maxHPLevel100: true,
  defLevel1: true,
  defLevel100: true,
  healLevel1: true,
  healLevel100: true,
  evasion: true,
  accuracy: true,
  crit: true,
  critDamagePercent: true,
} as const satisfies Prisma.StudentSelect;

export type DirectoryStats = Omit<
  Prisma.StudentGetPayload<{
    select: typeof directoryStatsSelect;
  }>,
  "id"
>;

export type DirectoryStudent = LayoutStudent & DirectoryStats;

const EMPTY_STATS: DirectoryStats = {
  streetBattleAdaptation: 0,
  outdoorBattleAdaptation: 0,
  indoorBattleAdaptation: 0,
  stability: 0,
  atkLevel1: 0,
  atkLevel100: 0,
  maxHPLevel1: 0,
  maxHPLevel100: 0,
  defLevel1: 0,
  defLevel100: 0,
  healLevel1: 0,
  healLevel100: 0,
  evasion: 0,
  accuracy: 0,
  crit: 0,
  critDamagePercent: 0,
};

export function withDirectoryStats(
  students: LayoutStudent[],
  stats: Record<string, DirectoryStats>,
): DirectoryStudent[] {
  return students.map((student) => ({
    ...student,
    ...(stats[student.id] ?? EMPTY_STATS),
  }));
}
