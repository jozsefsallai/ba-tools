import type { NewStudent } from "@/lib/game-data/contract";
import {
  getAllStudents,
  type StudentUpdate,
} from "@/lib/game-data/students.server";
import type { Student } from "~prisma";
import {
  cacheDir,
  loadMxDataSync,
  logger,
  parseSqlcipherKey,
  setLogger,
} from "../mx-data-sync";
import { UPDATE_STEPS } from "./steps";
import {
  type DetailedStudent,
  draftNewStudents,
  planStudents,
  STUDENTS_STEP,
  type StudentsPlan,
  studentsStep,
  toKnown,
  toKnownStudent,
  toUpdateStudents,
} from "./students";
import type {
  ApplyUpdate,
  PlannedStep,
  StepChoice,
  UpdateContext,
  UpdateMode,
  UpdateReport,
  UpdateUi,
} from "./types";

const ALL_STEPS = [
  STUDENTS_STEP,
  ...UPDATE_STEPS,
];

export const UPDATE_OPTIONS = {
  "sqlcipher-key": {
    type: "string",
  },
  "global-sqlcipher-key": {
    type: "string",
  },
  only: {
    type: "string",
  },
  skip: {
    type: "string",
  },
  plain: {
    type: "boolean",
    default: false,
  },
  quiet: {
    type: "boolean",
    default: false,
  },
  verbose: {
    type: "boolean",
    default: false,
  },
} as const;

type SelectValues = {
  only?: string;
  skip?: string;
};

type RunOptions = {
  mode: UpdateMode;
  values: SelectValues & {
    "sqlcipher-key"?: string;
    "global-sqlcipher-key"?: string;
  };
  /** Accepts full syncs without asking. */
  acceptAll?: boolean;
};

type Run = {
  options: RunOptions;
  ui: UpdateUi;
  context: Omit<UpdateContext, "students">;
  selected: Set<string>;
  report: UpdateReport;
  /** A check whose updates were accepted, so only full syncs are asked about. */
  isConfirmed: boolean;
};

type ChosenStep = Pick<PlannedStep, "step"> & {
  apply: ApplyUpdate;
};

function parseStepIds(value: string | undefined) {
  const known = ALL_STEPS.map(({ id }) => id);

  const ids = (value ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);

  const unknown = ids.filter((id) => !known.includes(id));

  if (unknown.length > 0) {
    console.error(
      `Unknown step ${unknown.join(", ")}. The steps are ${known.join(", ")}.`,
    );

    process.exit(1);
  }

  return ids;
}

function selectSteps({ only, skip }: SelectValues): Set<string> {
  const included = parseStepIds(only);
  const skipped = parseStepIds(skip);

  const selected = ALL_STEPS.map(({ id }) => id).filter(
    (id) =>
      (included.length === 0 || included.includes(id)) && !skipped.includes(id),
  );

  if (selected.length === 0) {
    console.error("--only and --skip leave no steps to run.");
    process.exit(1);
  }

  return new Set(selected);
}

async function checkMaintenance({ context, report }: Run) {
  const maintenance = await context.mx.getJpMaintenance({
    cacheDir,
    logger,
  });

  if (maintenance?.ongoing) {
    report.problems.push(
      `JP maintenance runs until ${maintenance.end}, so the game files may not be updated yet`,
    );
  }
}

async function detailNewStudents(
  { ui, report }: Run,
  newStudents: NewStudent[],
  students: Student[],
): Promise<DetailedStudent[]> {
  if (report.mode !== "update") {
    return draftNewStudents(newStudents, students);
  }

  if (newStudents.length > 0 && !ui.canAsk) {
    report.problems.push(
      `${newStudents.length} new students were left out, because their names can only be asked for in a terminal: ${newStudents.map((student) => student.Name).join(", ")}`,
    );

    return [];
  }

  const known = students.map(toKnown);
  const detailed: DetailedStudent[] = [];

  for (const data of newStudents) {
    const student = {
      data,
      details: await ui.askNewStudent(data, known),
    };

    known.push(toKnownStudent(student));
    detailed.push(student);
  }

  return detailed;
}

/**
 * Settles which official names replace the ones students got at JP release. The
 * release is only noticed once, so without an answer it's left for another run.
 */
async function resolveNameChanges(
  { options, ui, report }: Run,
  updates: StudentUpdate[],
): Promise<StudentUpdate[]> {
  if (report.mode !== "update") {
    return updates;
  }

  const resolved: StudentUpdate[] = [];

  for (const update of updates) {
    const hasNameChanges = update.nameChanges.length > 0;

    if (hasNameChanges && !ui.canAsk && !options.acceptAll) {
      report.problems.push(
        `${update.student.name} was left out, because Global has other names for them; run this in a terminal, or pass --yes to use Global's`,
      );

      continue;
    }

    const accepted =
      hasNameChanges && (!ui.canAsk || (await ui.askNames(update)));

    resolved.push({
      ...update,
      changes: accepted
        ? [
            ...update.changes,
            ...update.nameChanges,
          ]
        : update.changes,
      nameChanges: [],
    });
  }

  return resolved.filter((update) => update.changes.length > 0);
}

function hasNameChanges({ updates }: StudentsPlan) {
  return updates.some(({ nameChanges }) => nameChanges.length > 0);
}

/** Plans the students, whom every other step refers to. */
async function planStudentsStep(
  run: Run,
  students: Student[],
  plan: StudentsPlan,
): Promise<DetailedStudent[]> {
  const { ui, selected, report } = run;

  if (!selected.has(STUDENTS_STEP.id)) {
    return [];
  }

  const newStudents = await detailNewStudents(run, plan.newStudents, students);
  const updates = await resolveNameChanges(run, plan.updates);

  const planned = studentsStep(
    {
      newStudents,
      updates,
    },
    students.length,
  );

  report.planned = [
    planned,
    ...report.planned.filter(({ step }) => step.id !== STUDENTS_STEP.id),
  ];

  ui.stepPlanned(planned);

  return newStudents;
}

/** Works out what the other steps would change, saving nothing. */
async function planOtherSteps(
  { ui, selected, report }: Run,
  context: UpdateContext,
) {
  // One at a time: the steps share the download cache
  for (const step of UPDATE_STEPS.filter(({ id }) => selected.has(id))) {
    ui.stepStarted(step);

    const planned: PlannedStep = {
      step,
      plan: null,
      error: null,
    };

    try {
      planned.plan = await step.plan(context);
    } catch (err) {
      planned.error = (err as Error).message;
      report.problems.push(
        `${step.title} couldn't be checked: ${planned.error}`,
      );
    }

    report.planned.push(planned);
    ui.stepPlanned(planned);
  }
}

function defaultChoices({ options, report }: Run, changed: PlannedStep[]) {
  const choices = new Map<string, StepChoice>();

  for (const { step, plan } of changed) {
    const isRefused = plan?.fullSync && !options.acceptAll;

    choices.set(step.id, isRefused ? "skip" : "full");

    if (isRefused) {
      report.problems.push(
        `${step.title} needs a full sync (${plan.fullSync?.reason}); pass --yes to accept it`,
      );
    }
  }

  return choices;
}

/** Skips what refers to new students when they aren't added themselves. */
function skipWithoutStudents(
  { report }: Run,
  changed: PlannedStep[],
  choices: Map<string, StepChoice>,
) {
  const students = changed.find(({ step }) => step.id === STUDENTS_STEP.id);
  const hasNew = students?.plan?.changes.some(({ kind }) => kind === "new");

  if (!hasNew || (choices.get(STUDENTS_STEP.id) ?? "skip") !== "skip") {
    return choices;
  }

  const left = changed.filter(
    ({ step }) =>
      step.savesStudents && (choices.get(step.id) ?? "skip") !== "skip",
  );

  if (left.length > 0) {
    report.problems.push(
      `${left.map(({ step }) => step.title).join(", ")} were skipped too, because they include the new students, who weren't added`,
    );
  }

  return new Map([
    ...choices,
    ...left.map(
      ({ step }) =>
        [
          step.id,
          "skip",
        ] as const,
    ),
  ]);
}

async function chooseSteps(run: Run): Promise<ChosenStep[]> {
  const { options, ui, report } = run;

  const changed = report.planned.filter(
    ({ plan }) => plan && plan.changes.length > 0,
  );

  if (changed.length === 0) {
    return [];
  }

  const needsChoice =
    !run.isConfirmed || changed.some(({ plan }) => plan?.fullSync);

  const answers =
    ui.canAsk && !options.acceptAll && needsChoice
      ? await ui.chooseSteps(changed)
      : defaultChoices(run, changed);

  const choices = skipWithoutStudents(run, changed, answers);
  const chosen: ChosenStep[] = [];

  for (const { step, plan } of changed) {
    const choice = choices.get(step.id) ?? "skip";

    const apply =
      choice === "fallback" ? plan?.fullSync?.fallback?.apply : plan?.apply;

    if (choice === "skip" || !apply) {
      const outcome = {
        step,
        status: "skipped" as const,
        summary: "skipped",
      };

      report.outcomes.push(outcome);
      ui.stepDone(outcome);
      continue;
    }

    chosen.push({
      step,
      apply,
    });
  }

  return chosen;
}

async function applySteps({ ui, report }: Run, steps: ChosenStep[]) {
  ui.applyStarted(steps.map(({ step }) => step));

  for (const { step, apply } of steps) {
    ui.stepApplying(step);

    try {
      const { summary, problems } = await apply();

      const outcome = {
        step,
        status: "applied" as const,
        summary,
      };

      report.outcomes.push(outcome);
      report.problems.push(
        ...problems.map((problem) => `${step.title}: ${problem}`),
      );

      ui.stepDone(outcome);
    } catch (err) {
      const outcome = {
        step,
        status: "failed" as const,
        summary: (err as Error).message,
      };

      report.outcomes.push(outcome);
      report.problems.push(`${step.title} failed: ${outcome.summary}`);
      ui.stepDone(outcome);

      // Everything after them refers to the students
      if (step.id === STUDENTS_STEP.id) {
        report.problems.push(
          "The other updates were left out because the students failed; run this again",
        );

        return;
      }
    }
  }
}

async function planAll(run: Run, students: Student[], plan: StudentsPlan) {
  const { ui, context, report } = run;

  report.planned = [];
  report.problems = [];

  await checkMaintenance(run);

  if (run.selected.has(STUDENTS_STEP.id)) {
    report.problems.push(...plan.problems);
  }

  const newStudents = await planStudentsStep(run, students, plan);

  await planOtherSteps(run, {
    ...context,
    students: toUpdateStudents(students, newStudents),
  });

  ui.planReady(report);
}

/** Turns a finished check into an update, asking what a check leaves open. */
async function continueWithUpdate(
  run: Run,
  students: Student[],
  plan: StudentsPlan,
) {
  run.report.mode = "update";
  run.isConfirmed = true;

  if (!run.selected.has(STUDENTS_STEP.id)) {
    return;
  }

  // The other steps were checked with made up ids for the new students
  if (plan.newStudents.length > 0) {
    startUi(run);
    await planAll(run, students, plan);
  } else if (hasNameChanges(plan)) {
    await planStudentsStep(run, students, plan);
  }
}

function startUi({ ui, report, selected }: Run) {
  ui.start(
    report.mode,
    ALL_STEPS.filter(({ id }) => selected.has(id)),
  );
}

async function runSteps(run: Run) {
  const { ui, context, report } = run;

  // Every step needs the game's students, selected or not
  if (run.selected.has(STUDENTS_STEP.id)) {
    ui.stepStarted(STUDENTS_STEP);
  }

  const { gameVersion, students: gameStudents } = await context.mx.listStudents(
    context.files,
  );

  report.gameVersion = gameVersion;
  context.gameStudents = gameStudents;
  ui.setGameVersion(gameVersion);

  const students = await getAllStudents();
  const plan = planStudents(gameStudents, students);

  await planAll(run, students, plan);

  const canUpdate =
    report.mode === "check" &&
    report.planned.some((planned) => planned.plan?.changes.length);

  if (canUpdate && (await ui.offerUpdate())) {
    await continueWithUpdate(run, students, plan);
  }

  if (report.mode === "update") {
    const chosen = await chooseSteps(run);

    if (chosen.length > 0) {
      await applySteps(run, chosen);
    }
  }

  await ui.finish(report);
}

/** Checks both servers for updates, applies them in update mode, and exits. */
export async function runUpdates(
  options: RunOptions,
  createUi: () => Promise<UpdateUi>,
): Promise<never> {
  const { values, mode } = options;

  // Whatever these reject has to be printed before the UI takes the terminal
  const selected = selectSteps(values);

  const files = {
    sqlcipherKey: parseSqlcipherKey(values["sqlcipher-key"]),
    globalSqlcipherKey: parseSqlcipherKey(values["global-sqlcipher-key"]),
    cacheDir,
    logger,
  };

  const mx = await loadMxDataSync();
  const ui = await createUi();

  setLogger(ui.logger);

  const report: UpdateReport = {
    mode,
    gameVersion: {
      jp: "",
      global: "",
    },
    planned: [],
    outcomes: [],
    problems: [],
  };

  const run: Run = {
    options,
    ui,
    context: {
      mx,
      files,
      gameStudents: [],
    },
    selected,
    report,
    isConfirmed: false,
  };

  startUi(run);

  try {
    await runSteps(run);
  } catch (err) {
    ui.abort();
    console.error(`Couldn't finish: ${(err as Error).message}`);
    process.exit(1);
  }

  // Exiting drops what a pipe hasn't taken yet
  await new Promise<void>((resolve) => {
    process.stdout.write("", () => resolve());
  });

  process.exit(report.problems.length > 0 ? 1 : 0);
}
