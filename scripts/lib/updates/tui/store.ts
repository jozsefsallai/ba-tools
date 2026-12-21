import type { NewStudent } from "@/lib/game-data/contract";
import type {
  NewStudentDetails,
  StudentUpdate,
} from "@/lib/game-data/students.server";
import type { KnownStudent } from "../students";
import type {
  PlannedStep,
  StepChoice,
  StepInfo,
  StepOutcome,
  UpdateMode,
  UpdateReport,
} from "../types";

const LOG_LINES = 200;

export type StepRow = {
  step: StepInfo;
  status: "waiting" | "running" | "planned" | "done";
  startedAt: number;
  planned: PlannedStep | null;
  /** `null` until a full sync is accepted or declined. */
  choice: StepChoice | null;
  outcome: StepOutcome | null;
  log: string[];
};

export type Question =
  | {
      kind: "student";
      data: NewStudent;
      known: KnownStudent[];
      answer: (details: NewStudentDetails) => void;
    }
  | {
      kind: "names";
      update: StudentUpdate;
      answer: (accepted: boolean) => void;
    }
  | {
      kind: "choices";
      answer: (choices: Map<string, StepChoice>) => void;
    }
  | {
      kind: "offer";
      answer: (accepted: boolean) => void;
    }
  | {
      kind: "close";
      answer: () => void;
    };

export type TuiState = {
  mode: UpdateMode;
  phase: "checking" | "applying" | "finished";
  gameVersion: UpdateReport["gameVersion"] | null;
  rows: StepRow[];
  /** The step running now, which gets what's logged. */
  activeId: string | null;
  question: Question | null;
  problems: string[];
};

export type TuiStore = {
  getState: () => TuiState;
  subscribe: (listener: () => void) => () => void;
  update: (changes: Partial<TuiState>) => void;
  updateRow: (id: string, changes: Partial<StepRow>) => void;
  log: (message: string) => void;
};

export function createRow(step: StepInfo): StepRow {
  return {
    step,
    status: "waiting",
    startedAt: 0,
    planned: null,
    choice: null,
    outcome: null,
    log: [],
  };
}

export function createStore(): TuiStore {
  const listeners = new Set<() => void>();

  let state: TuiState = {
    mode: "check",
    phase: "checking",
    gameVersion: null,
    rows: [],
    activeId: null,
    question: null,
    problems: [],
  };

  function update(changes: Partial<TuiState>) {
    state = {
      ...state,
      ...changes,
    };

    for (const listener of listeners) {
      listener();
    }
  }

  function updateRow(id: string, changes: Partial<StepRow>) {
    update({
      rows: state.rows.map((row) =>
        row.step.id === id
          ? {
              ...row,
              ...changes,
            }
          : row,
      ),
    });
  }

  function log(message: string) {
    const active = state.rows.find((row) => row.step.id === state.activeId);
    const lines = message.split("\n").filter((line) => line.trim());

    if (active && lines.length > 0) {
      updateRow(active.step.id, {
        log: [
          ...active.log,
          ...lines,
        ].slice(-LOG_LINES),
      });
    }
  }

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);

      return () => listeners.delete(listener);
    },
    update,
    updateRow,
    log,
  };
}
