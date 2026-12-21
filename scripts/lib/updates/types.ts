import type {
  DataSyncModule,
  NewStudent,
  SpriteStudent,
  SyncLogger,
} from "@/lib/game-data/contract";
import type {
  NewStudentDetails,
  StudentUpdate,
} from "@/lib/game-data/students.server";
import type { FieldDiff } from "./field-diff";
import type { KnownStudent } from "./students";

export type GameServer = "JP" | "Global";

export type UpdateChange = {
  /** `unrecorded` is published, but nothing says what it was made from. */
  kind: "new" | "changed" | "removed" | "unrecorded";
  servers: GameServer[];
  label: string;
  /** The old and new values, when the step compares more than checksums. */
  diffs?: FieldDiff[];
};

export type UpdateStudent = SpriteStudent & {
  name: string;
  /** Not in the database when the run started. */
  isNew: boolean;
};

export type UpdateContext = {
  mx: DataSyncModule;
  /** The options every mx-data-sync call shares. */
  files: {
    sqlcipherKey?: string;
    globalSqlcipherKey?: string;
    cacheDir: string;
    logger: SyncLogger;
  };
  /** The database's students, and the new ones this run adds before the rest. */
  students: UpdateStudent[];
  gameStudents: NewStudent[];
};

export type ApplyResult = {
  summary: string;
  /** What didn't make it and needs a look or another run. */
  problems: string[];
};

export type ApplyUpdate = () => Promise<ApplyResult>;

export type FullSync = {
  reason: string;
  /** What to do instead when the full sync is declined. */
  fallback: {
    label: string;
    apply: ApplyUpdate;
  } | null;
};

export type UpdatePlan = {
  changes: UpdateChange[];
  warnings: string[];
  fullSync: FullSync | null;
  apply: ApplyUpdate;
};

export type UpdateStep = {
  id: string;
  title: string;
  plan: (context: UpdateContext) => Promise<UpdatePlan>;
  /** Its plan has rows or files of the run's new students. */
  savesStudents?: boolean;
};

export type PlannedStep = {
  step: Pick<UpdateStep, "id" | "title" | "savesStudents">;
  /** `null` when the step couldn't be checked. */
  plan: UpdatePlan | null;
  error: string | null;
};

export type StepInfo = PlannedStep["step"];

export type StepChoice = "full" | "fallback" | "skip";

export type StepOutcome = {
  step: StepInfo;
  status: "applied" | "skipped" | "failed";
  summary: string;
};

export type UpdateMode = "check" | "dry-run" | "update";

export type UpdateReport = {
  mode: UpdateMode;
  gameVersion: {
    jp: string;
    global: string;
  };
  planned: PlannedStep[];
  outcomes: StepOutcome[];
  /** What needs a look or another run; a report with any exits with 1. */
  problems: string[];
};

/** How a run shows its progress and asks what it needs to know. */
export type UpdateUi = {
  logger: SyncLogger;
  /** Without it, nothing is asked and what needs an answer is left out. */
  canAsk: boolean;
  start: (mode: UpdateMode, steps: StepInfo[]) => void;
  setGameVersion: (gameVersion: UpdateReport["gameVersion"]) => void;
  stepStarted: (step: StepInfo) => void;
  stepPlanned: (planned: PlannedStep) => void;
  planReady: (report: UpdateReport) => void;
  /** Whether to go on and apply what a check found. */
  offerUpdate: () => Promise<boolean>;
  askNewStudent: (
    data: NewStudent,
    known: KnownStudent[],
  ) => Promise<NewStudentDetails>;
  /** Whether Global's official names replace the ones the student has. */
  askNames: (update: StudentUpdate) => Promise<boolean>;
  /** What to do with each step that has changes, by step id. */
  chooseSteps: (planned: PlannedStep[]) => Promise<Map<string, StepChoice>>;
  applyStarted: (steps: StepInfo[]) => void;
  stepApplying: (step: StepInfo) => void;
  stepDone: (outcome: StepOutcome) => void;
  finish: (report: UpdateReport) => Promise<void>;
  /** Gives the terminal back after an error. */
  abort: () => void;
};
