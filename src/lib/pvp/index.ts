import type { PvpIconCardKind } from "@/lib/pvp/icon-card";
import type { PvpIconMatch } from "@/lib/pvp/icon-match";
import type { PvpOpponentNameRecognition } from "@/lib/pvp/opponent-name-types";
import type { Student } from "@/lib/types";

export const PVP_OCR_CONFIDENCE_THRESHOLD = 75;

const TEAM_SLOTS = 6;
const STRIKER_SLOTS = 4;

// Below this, a level label OCR'd from the name line can't be trusted to mark
// where the name starts
const LEVEL_WORD_MIN_CONFIDENCE = 85;

export type PvpOcrMode = "text" | "digits";
export type PvpStudentIdentity = Pick<Student, "id" | "name">;

export type PvpUnitPosition = {
  sourceIndex: number;
  combatClass: Student["combatClass"] | null;
};

export type PvpPixelImage = {
  width: number;
  height: number;
  pixels: Uint8ClampedArray;
  iconCard?: PvpIconCardKind;
};

export type PvpOcrField<T> = {
  value: T | null;
  rawText: string;
  confidence: number;
  uncertain: boolean;
  crop: PvpPixelImage | null;
  alternatives?: PvpOcrReading[];
};

export type PvpOcrReading = {
  rawText: string;
  confidence: number;
  language: string;
  preprocessing: string;
};

export type PvpStudentField = PvpOcrField<string> & {
  iconMatch: PvpIconMatch;
};

export type PvpExtractedUnit = PvpUnitPosition & {
  student: PvpStudentField;
  damage: PvpOcrField<number>;
};

export type PvpBattleInfo = {
  battleType: PvpOcrField<"ATTACK" | "DEFENSE">;
  result: PvpOcrField<"WIN" | "LOSE">;
  enemyName: PvpOcrField<string>;
  enemyNameRecognition?: PvpOpponentNameRecognition;
  enemyNameStatus: "named" | "anonymous" | "unknown";
  enemyStudentRep: PvpStudentField;
  myUnits: PvpExtractedUnit[];
  enemyUnits: PvpExtractedUnit[];
};

export type PvpExtractionResult = {
  valid: boolean;
  battle: PvpBattleInfo | null;
  elapsedMs: number;
};

export type PvpOcrProgress = {
  stage: "loading" | "ready" | "recognizing";
  progress: number;
};

// Transient editor metadata. It is deliberately not part of saved records.
export type PvpUnitImport = Pick<PvpExtractedUnit, "student" | "damage"> & {
  candidateIds: string[];
};

type PvpLevelWord = {
  text: string;
  confidence: number;
  bbox: {
    x1: number;
  };
};

type PvpReportSlot<T> = {
  student?: T;
  damage?: number;
  report?: PvpUnitImport;
};

function pvpLevelPrefix(words: PvpLevelWord[]) {
  const first = words[0]?.text ?? "";

  // "Lv.12" read as one word, or "Lv." and "12" as two
  if (/^Lv[.．]?\p{Nd}+$/iu.test(first)) {
    return words.slice(0, 1);
  }

  if (/^Lv[.．]?$/iu.test(first) && /^\p{Nd}+$/u.test(words[1]?.text ?? "")) {
    return words.slice(0, 2);
  }

  return [];
}

export function getPvpLevelEnd(words: PvpLevelWord[]) {
  const prefix = pvpLevelPrefix(words);

  return prefix.length &&
    prefix.every((word) => word.confidence >= LEVEL_WORD_MIN_CONFIDENCE)
    ? prefix.at(-1)?.bbox.x1
    : undefined;
}

export function parsePvpOpponentName(text: string): string | null {
  // Remove only the first level label; later labels can belong to the username.
  const level = /Lv\s*[.．]?\s*\p{Nd}+/iu.exec(text);

  if (!level) {
    return null;
  }

  const name = text.slice(level.index + level[0].length).trim();

  return name || null;
}

export function parsePvpDamage(text: string): number | null {
  const trimmed = text.trim();

  if (!/^\d+$/.test(trimmed)) {
    return null;
  }

  const damage = Number(trimmed);

  return Number.isSafeInteger(damage) && damage >= 0 ? damage : null;
}

export function getPvpEnemyNameStatus(
  field: PvpOcrField<string>,
  anonymousIcon = false,
): PvpBattleInfo["enemyNameStatus"] {
  if (anonymousIcon) {
    return "anonymous";
  }

  if (!field.value) {
    return "unknown";
  }

  return "named";
}

export function resolvePvpReportTeam<
  T extends PvpStudentIdentity & Pick<Student, "combatClass">,
>(units: PvpExtractedUnit[], students: T[]) {
  const team: PvpReportSlot<T>[] = Array.from(
    {
      length: TEAM_SLOTS,
    },
    () => ({}),
  );

  let striker = 0;
  let special = STRIKER_SLOTS;

  for (const unit of units) {
    const student = students.find(
      (student) => student.id === unit.student.iconMatch.studentId,
    );

    const candidates = unit.student.iconMatch.candidates.flatMap(
      (candidate) => {
        const match = students.find(
          (student) => student.id === candidate.studentId,
        );

        return match
          ? [
              match,
            ]
          : [];
      },
    );

    const combatClass =
      unit.combatClass ??
      student?.combatClass ??
      (unit.sourceIndex < STRIKER_SLOTS ? "Main" : "Support");

    let index = combatClass === "Main" ? striker++ : special++;
    let mismatch = student != null && student.combatClass !== combatClass;

    if (
      index >= (combatClass === "Main" ? STRIKER_SLOTS : TEAM_SLOTS) ||
      team[index].report
    ) {
      // Keep unexpected column classifications in a vacant slot
      index = team.findIndex((item) => !item.report);
      mismatch = true;

      if (index === -1) {
        continue;
      }
    }

    team[index] = {
      student,
      damage: unit.damage.value ?? undefined,
      report: {
        student: {
          ...unit.student,
          value: student?.name ?? null,
          uncertain:
            unit.student.uncertain ||
            !student ||
            mismatch ||
            unit.combatClass == null,
        },
        damage: unit.damage,
        candidateIds: candidates.slice(0, 3).map((candidate) => candidate.id),
      },
    };
  }

  return team;
}

export function correctPvpImportedItem<
  T extends {
    report?: PvpUnitImport;
  },
>(item: T, changes: Partial<T>) {
  const report = item.report && {
    ...item.report,
    student: {
      ...item.report.student,
    },
    damage: {
      ...item.report.damage,
    },
  };

  if (report) {
    if ("student" in changes) {
      report.student.uncertain = false;
    }

    if ("damage" in changes) {
      report.damage.uncertain = false;
    }
  }

  return {
    ...item,
    ...changes,
    report,
  };
}
