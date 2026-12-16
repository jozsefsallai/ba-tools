import { wilsonInterval } from "./pvpRankings";

// Opponents ranked high enough only show the first striker and the Special
// students of their defense until you attack.
const HIDDEN_SLOTS_START = 1;
const STRIKER_SLOTS = 4;

export type ReportedTeam = (string | null)[];

type ReportedRecord = {
  wins: number;
  losses: number;
};

export type ReportedBattles = {
  attackTeam: ReportedTeam;
  defenseTeam: ReportedTeam;
  record: ReportedRecord;
};

type ReportedDefense = {
  studentIds: ReportedTeam;
  record: ReportedRecord;
};

type ReportedAttack = ReportedDefense & {
  defenses: number;
};

export type HiddenTeamsReport = {
  record: ReportedRecord;
  defenseCount: number;
  defenses: ReportedDefense[];
  attacks: ReportedAttack[];
  hiddenStudents: {
    studentId: string;
    battles: number;
  }[];
};

function addRecord(target: ReportedRecord, record: ReportedRecord) {
  target.wins += record.wins;
  target.losses += record.losses;
}

function battleCount({ wins, losses }: ReportedRecord) {
  return wins + losses;
}

function reliability({ record }: ReportedAttack) {
  return wilsonInterval(record.wins, battleCount(record)).lower;
}

export function getHiddenTeamsReport(
  battles: ReportedBattles[],
): HiddenTeamsReport {
  const total = {
    wins: 0,
    losses: 0,
  };

  const defenses = new Map<string, ReportedDefense>();
  const attacks = new Map<
    string,
    ReportedDefense & {
      against: Set<string>;
    }
  >();
  const hiddenStudents = new Map<string, number>();

  for (const { attackTeam, defenseTeam, record } of battles) {
    addRecord(total, record);

    const defenseKey = defenseTeam.join();

    const defense = defenses.get(defenseKey) ?? {
      studentIds: defenseTeam,
      record: {
        wins: 0,
        losses: 0,
      },
    };

    addRecord(defense.record, record);
    defenses.set(defenseKey, defense);

    for (const studentId of defenseTeam.slice(
      HIDDEN_SLOTS_START,
      STRIKER_SLOTS,
    )) {
      if (studentId) {
        hiddenStudents.set(
          studentId,
          (hiddenStudents.get(studentId) ?? 0) + battleCount(record),
        );
      }
    }

    if (!attackTeam.some(Boolean)) {
      continue;
    }

    const attackKey = attackTeam.join();

    const attack = attacks.get(attackKey) ?? {
      studentIds: attackTeam,
      record: {
        wins: 0,
        losses: 0,
      },
      against: new Set<string>(),
    };

    addRecord(attack.record, record);
    attack.against.add(defenseKey);
    attacks.set(attackKey, attack);
  }

  return {
    record: total,
    defenseCount: defenses.size,
    defenses: [
      ...defenses.values(),
    ].sort((a, b) => battleCount(b.record) - battleCount(a.record)),
    attacks: [
      ...attacks.values(),
    ]
      .filter(({ record }) => record.wins > 0)
      .map(({ against, ...attack }) => ({
        ...attack,
        defenses: against.size,
      }))
      .sort(
        (a, b) =>
          reliability(b) - reliability(a) ||
          battleCount(b.record) - battleCount(a.record),
      ),
    hiddenStudents: [
      ...hiddenStudents,
    ]
      .map(([studentId, battles]) => ({
        studentId,
        battles,
      }))
      .sort((a, b) => b.battles - a.battles),
  };
}
