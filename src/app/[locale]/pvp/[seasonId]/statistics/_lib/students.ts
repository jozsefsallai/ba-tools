import type { FunctionReturnType } from "convex/server";
import { STRIKER_SLOTS } from "@/app/[locale]/pvp/_lib/team";
import {
  addResult,
  type BattleRecord,
  battleCount,
  countStudents,
  emptyRecord,
  type Keyed,
  type SeasonMatch,
  sumRecords,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import type { LayoutStudent } from "@/lib/data/layout-students";
import type { PVPMatchType } from "@/lib/types";
import type { api } from "~convex/api";

export const USAGE_ROLES = [
  "all",
  "attack",
  "defense",
] as const;

export const USAGE_SCOPES = [
  "own",
  "opponent",
  "everyone",
] as const;

export type UsageRole = (typeof USAGE_ROLES)[number];

export type UsageScope = (typeof USAGE_SCOPES)[number];

export type TeamSide = Exclude<UsageScope, "everyone">;

export type RoleUsage = {
  record: BattleRecord;
  slots: number[];
};

export type StudentUsage = {
  studentId: string;
  attack: RoleUsage;
  defense: RoleUsage;
};

export type UsageStats = {
  teams: Record<PVPMatchType, number>;
  students: Map<string, StudentUsage>;
};

type PublicUsage = NonNullable<
  FunctionReturnType<typeof api.pvpStats.getStudentUsage>
>;

function emptyRoleUsage(): RoleUsage {
  return {
    record: emptyRecord(),
    slots: Array(STRIKER_SLOTS).fill(0),
  };
}

function teamOf(match: SeasonMatch, side: TeamSide) {
  return side === "own" ? match.ownTeam : match.opponentTeam;
}

function roleOf(match: SeasonMatch, side: TeamSide): PVPMatchType {
  const isAttacking = (match.matchType === "attack") === (side === "own");

  return isAttacking ? "attack" : "defense";
}

function wonBy(match: SeasonMatch, side: TeamSide) {
  return match.won === (side === "own");
}

export function studentUsage(
  matches: SeasonMatch[],
  side: TeamSide,
): UsageStats {
  const teams = {
    attack: 0,
    defense: 0,
  };

  const students = new Map<string, StudentUsage>();

  for (const match of matches) {
    const team = teamOf(match, side);

    if (!team.some(Boolean)) {
      continue;
    }

    const role = roleOf(match, side);

    teams[role] += 1;

    for (const [slot, studentId] of team.entries()) {
      if (!studentId) {
        continue;
      }

      const usage = students.get(studentId) ?? {
        studentId,
        attack: emptyRoleUsage(),
        defense: emptyRoleUsage(),
      };

      addResult(usage[role].record, wonBy(match, side));

      if (slot < STRIKER_SLOTS) {
        usage[role].slots[slot] += 1;
      }

      students.set(studentId, usage);
    }
  }

  return {
    teams,
    students,
  };
}

export function publicStudentUsage(usage: PublicUsage): UsageStats {
  return {
    teams: {
      attack: usage.battles,
      defense: usage.battles,
    },
    students: new Map(
      usage.students.map((student) => [
        student.studentId,
        {
          studentId: student.studentId,
          attack: {
            record: {
              wins: student.attackWins,
              losses: student.attacks - student.attackWins,
            },
            slots: student.attackSlots,
          },
          defense: {
            record: {
              wins: student.defenseWins,
              losses: student.defenses - student.defenseWins,
            },
            slots: student.defenseSlots,
          },
        },
      ]),
    ),
  };
}

export function usageInRole(usage: StudentUsage, role: UsageRole): RoleUsage {
  if (role !== "all") {
    return usage[role];
  }

  return {
    record: sumRecords(usage.attack.record, usage.defense.record),
    slots: usage.attack.slots.map(
      (count, slot) => count + usage.defense.slots[slot],
    ),
  };
}

export function usageRate(
  stats: UsageStats,
  studentId: string,
  role: UsageRole,
) {
  const teams =
    role === "all"
      ? stats.teams.attack + stats.teams.defense
      : stats.teams[role];

  if (teams === 0) {
    return null;
  }

  const usage = stats.students.get(studentId);

  return usage ? battleCount(usageInRole(usage, role).record) / teams : 0;
}

export function studentScenarios(
  matches: SeasonMatch[],
  side: TeamSide,
  studentId: string,
  role: UsageRole,
) {
  const partners = new Map<string, Keyed<string>>();
  const opponents = new Map<string, Keyed<string>>();

  for (const match of matches) {
    const team = teamOf(match, side);

    if (
      !team.includes(studentId) ||
      (role !== "all" && roleOf(match, side) !== role)
    ) {
      continue;
    }

    const won = wonBy(match, side);

    countStudents(
      partners,
      team.filter((id) => id !== studentId),
      won,
    );

    countStudents(
      opponents,
      teamOf(match, side === "own" ? "opponent" : "own"),
      won,
    );
  }

  return {
    partners: [
      ...partners.values(),
    ],
    opponents: [
      ...opponents.values(),
    ],
  };
}

export function strikerTypeCounts<Field extends "attackType" | "defenseType">(
  stats: UsageStats,
  role: UsageRole,
  studentMap: Record<string, LayoutStudent>,
  field: Field,
) {
  const counts = new Map<LayoutStudent[Field], number>();

  for (const usage of stats.students.values()) {
    const student = studentMap[usage.studentId];

    if (student?.combatClass !== "Main") {
      continue;
    }

    const type = student[field];
    const battles = battleCount(usageInRole(usage, role).record);

    if (battles > 0) {
      counts.set(type, (counts.get(type) ?? 0) + battles);
    }
  }

  return counts;
}
