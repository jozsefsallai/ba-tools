import type { NewStudent, SyncLogger } from "@/lib/game-data/contract";
import {
  type AllStudentNames,
  type NewStudentDetails,
  STUDENT_LOCALES,
  type StudentUpdate,
} from "@/lib/game-data/students.server";
import { ask, canPrompt, closePrompts, confirm } from "./prompts";
import { printPlan, printResults } from "./report";
import {
  checkBase,
  checkName,
  checkStudentId,
  type KnownStudent,
  LOCALE_NAMES,
  suggestBase,
  suggestId,
  suggestNames,
} from "./students";
import type { FullSync, PlannedStep, StepChoice, UpdateUi } from "./types";

const NAME_LABELS = {
  name: "display name",
  firstName: "first name",
  lastName: "last name",
} as const;

type PlainUiOptions = {
  quiet: boolean;
  verbose: boolean;
};

async function askBase(data: NewStudent, known: KnownStudent[]) {
  const suggested = suggestBase(data, known);

  const answer = await ask(
    `Base variant ID (${suggested ? '"none" if this is no alt' : "empty if this is no alt"})`,
    {
      defaultValue: suggested?.id,
      validate: (value) => (value === "none" ? null : checkBase(value, known)),
    },
  );

  return known.find(({ id }) => id === answer);
}

async function askStudentNames(
  suggested: AllStudentNames,
): Promise<AllStudentNames> {
  const names = {
    ...suggested,
  };

  for (const locale of STUDENT_LOCALES) {
    const own = {
      ...suggested[locale],
    };

    for (const part of [
      "name",
      "firstName",
      "lastName",
    ] as const) {
      own[part] = await ask(`${LOCALE_NAMES[locale]} ${NAME_LABELS[part]}`, {
        defaultValue: own[part],
        validate: (value) => checkName(part, value),
      });
    }

    names[locale] = own;
  }

  return names;
}

function describeDetails({ id, baseVariantId, names }: NewStudentDetails) {
  return [
    `  ID: ${id}${baseVariantId ? ` (alt of ${baseVariantId})` : ""}`,
    ...STUDENT_LOCALES.map(
      (locale) =>
        `  ${LOCALE_NAMES[locale]}: ${names[locale].name} (${names[locale].lastName} ${names[locale].firstName})`,
    ),
  ].join("\n");
}

async function askNewStudent(
  data: NewStudent,
  known: KnownStudent[],
): Promise<NewStudentDetails> {
  while (true) {
    console.error(
      `\nNew student: ${data.Name} (${data.DevName}), ${data.StarGrade}★ ${data.School}\nEnter keeps the value in brackets.`,
    );

    const base = await askBase(data, known);
    const names = await askStudentNames(suggestNames(data, base, known));

    const details = {
      id: await ask("Student ID", {
        defaultValue: suggestId(data, base, names, known),
        validate: (value) => checkStudentId(value, known),
      }),
      baseVariantId: base?.id ?? null,
      names,
    };

    console.error(`\n${describeDetails(details)}`);

    if (await confirm("Is this right?", true)) {
      return details;
    }
  }
}

function askNames({ student, nameChanges }: StudentUpdate) {
  const lines = nameChanges.map(
    ({ field, from, to }) => `  ${field}: ${from} -> ${to}`,
  );

  console.error(
    `\n${student.name} is out on Global with other names:\n${lines.join("\n")}`,
  );

  return confirm("Use the official names?", true);
}

async function askFullSync(
  title: string,
  { reason, fallback }: FullSync,
): Promise<StepChoice> {
  if (
    await confirm(`\n${title} needs a full sync: ${reason}. Run it?`, false)
  ) {
    return "full";
  }

  const useFallback =
    fallback &&
    (await confirm(
      `Sync ${fallback.label} of ${title.toLowerCase()} instead?`,
      true,
    ));

  return useFallback ? "fallback" : "skip";
}

async function chooseSteps(planned: PlannedStep[]) {
  const choices = new Map<string, StepChoice>();

  for (const { step, plan } of planned) {
    choices.set(
      step.id,
      plan?.fullSync ? await askFullSync(step.title, plan.fullSync) : "full",
    );
  }

  return choices;
}

function plainLogger(quiet: boolean): SyncLogger {
  function log(message: string) {
    if (!quiet) {
      console.error(message);
    }
  }

  // Whatever goes wrong is in the report too, so quiet loses nothing
  return {
    info: log,
    warn: (message) => log(`warn: ${message}`),
    error: (message) => log(`error: ${message}`),
  };
}

/** Line by line output, with the report on stdout and the rest on stderr. */
export function createPlainUi({ quiet, verbose }: PlainUiOptions): UpdateUi {
  const logger = plainLogger(quiet);

  return {
    logger,
    canAsk: canPrompt(),
    start: () => {},
    setGameVersion: () => {},
    stepStarted: ({ title }) => logger.info(`Checking ${title.toLowerCase()}`),
    stepPlanned: () => {},
    planReady: (report) => printPlan(report, verbose),
    offerUpdate: async () => false,
    askNewStudent,
    askNames,
    chooseSteps,
    applyStarted: closePrompts,
    stepApplying: ({ title }) => logger.info(`Updating ${title.toLowerCase()}`),
    stepDone: ({ step, summary }) => logger.info(`${step.title}: ${summary}`),
    finish: async (report) => {
      closePrompts();
      printResults(report);
    },
    abort: closePrompts,
  };
}
