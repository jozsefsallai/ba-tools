import { db } from "../db";
import type {
  EngraveStepData,
  ExtractEngraveResult,
  StudentEngraveData,
} from "./contract";
import { requireGlobal } from "./require-global";

export type SaveEngraveResult = {
  steps: number;
  students: number;
};

export function toEngraveStepRow(step: EngraveStepData) {
  return {
    step: step.step,
    stage: step.stage,
    grade: step.grade,
    name: step.names.en ?? null,
    nameJP: step.names.jp ?? null,
    nameKR: step.names.kr ?? null,
    nameTW: step.names.tw ?? null,
    nameTH: step.names.th ?? null,
    stageName: step.stageNames.en ?? null,
    stageNameJP: step.stageNames.jp ?? null,
    stageNameKR: step.stageNames.kr ?? null,
    stageNameTW: step.stageNames.tw ?? null,
    stageNameTH: step.stageNames.th ?? null,
    credits: step.credits,
    materials: step.materials,
    elephs: step.elephs,
  };
}

export function toStudentEngraveRow(student: StudentEngraveData) {
  return {
    studentId: student.studentId,
    materialIds: student.materialIds,
    unlocksExLevel6: student.unlocksExLevel6,
    elephId: student.elephId,
    bonuses: student.bonuses,
  };
}

export async function saveEngrave({
  gameVersion,
  steps,
  students,
  warnings,
}: ExtractEngraveResult): Promise<SaveEngraveResult> {
  requireGlobal(gameVersion.global, warnings);

  await db.$transaction([
    // Only students with step 46 bring it along, so a run for a few others
    // must not delete it.
    db.engraveStep.deleteMany({
      where: {
        step: {
          in: steps.map(({ step }) => step),
        },
      },
    }),

    db.engraveStep.createMany({
      data: steps.map(toEngraveStepRow),
    }),

    db.studentEngrave.deleteMany({
      where: {
        studentId: {
          in: students.map(({ studentId }) => studentId),
        },
      },
    }),

    db.studentEngrave.createMany({
      data: students.map(toStudentEngraveRow),
    }),
  ]);

  return {
    steps: steps.length,
    students: students.length,
  };
}
