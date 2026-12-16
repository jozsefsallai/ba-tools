import { STRIKER_SLOTS } from "@/app/[locale]/pvp/_lib/team";
import {
  type BattleRecord,
  emptyRecord,
  recordOf,
  type SeasonMatch,
  teamKey,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import { getHiddenTeamsReport } from "~convex-lib/pvpHiddenTeams";
import { canonicalPvpTeam } from "~convex-lib/teamKey";

export const NOTHING_PICKED: VisibleStudents = [
  null,
  null,
  null,
];

export type VisibleStudents = [
  front: string | null,
  special: string | null,
  otherSpecial: string | null,
];

export type VisibleDefense = {
  key: string;
  students: VisibleStudents;
  matches: SeasonMatch[];
  record: BattleRecord;
  teams: number;
};

function visibleStudents(team: SeasonMatch["opponentTeam"]): VisibleStudents {
  const [special = null, otherSpecial = null] = team.slice(STRIKER_SLOTS);

  return [
    team[0],
    special,
    otherSpecial,
  ];
}

function inTeamOrder([front, ...specials]: VisibleStudents): VisibleStudents {
  const team = [
    front,
    null,
    null,
    null,
    ...specials,
  ].map((studentId) => ({
    studentId: studentId ?? undefined,
  }));

  return visibleStudents(
    canonicalPvpTeam(team).map(({ studentId }) => studentId ?? null),
  );
}

export function visibleDefenses(attacks: SeasonMatch[]): VisibleDefense[] {
  const groups = new Map<string, SeasonMatch[]>();

  for (const match of attacks) {
    if (!match.opponentTeam[0]) {
      continue;
    }

    const key = teamKey(visibleStudents(match.opponentTeam));
    const group = groups.get(key) ?? [];

    group.push(match);
    groups.set(key, group);
  }

  return [
    ...groups,
  ].map(([key, matches]) => ({
    key,
    students: visibleStudents(matches[0].opponentTeam),
    matches,
    record: recordOf(matches),
    teams: new Set(matches.map(({ opponentTeam }) => teamKey(opponentTeam)))
      .size,
  }));
}

function showsStudents(
  [front, ...specials]: VisibleStudents,
  [pickedFront, ...pickedSpecials]: VisibleStudents,
) {
  return (
    (!pickedFront || front === pickedFront) &&
    pickedSpecials.every((picked) => !picked || specials.includes(picked))
  );
}

export function pickedDefenses(
  defenses: VisibleDefense[],
  picked: VisibleStudents,
): VisibleDefense[] {
  const found = defenses.filter(({ students }) =>
    showsStudents(students, picked),
  );

  if (found.length > 0 || !picked.every(Boolean)) {
    return found;
  }

  const students = inTeamOrder(picked);

  return [
    {
      key: teamKey(students),
      students,
      matches: [],
      record: emptyRecord(),
      teams: 0,
    },
  ];
}

export function ownHiddenTeamsReport(attacks: SeasonMatch[]) {
  return getHiddenTeamsReport(
    attacks.map((match) => ({
      attackTeam: match.ownTeam,
      defenseTeam: match.opponentTeam,
      record: recordOf([
        match,
      ]),
    })),
  );
}

export function defenseOwners(attacks: SeasonMatch[]) {
  const owners = new Map<string, Set<string>>();

  for (const { opponentTeam, opponentName } of attacks.toReversed()) {
    if (!opponentName) {
      continue;
    }

    const key = teamKey(opponentTeam);
    const names = owners.get(key) ?? new Set();

    names.add(opponentName);
    owners.set(key, names);
  }

  return owners;
}
