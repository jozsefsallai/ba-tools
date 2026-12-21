import { describeDiff, excerptText, type FieldDiff } from "./field-diff";
import type { PlannedStep, UpdateChange, UpdateReport } from "./types";

const LISTED_CHANGES = 8;

export const LISTED_DIFFS = 8;

export const KIND_SIGNS = {
  new: "+",
  changed: "~",
  removed: "-",
  unrecorded: "?",
} as const satisfies Record<UpdateChange["kind"], string>;

const KINDS = [
  "new",
  "changed",
  "removed",
  "unrecorded",
] as const satisfies readonly UpdateChange["kind"][];

const KIND_NAMES = {
  new: "new",
  changed: "changed",
  removed: "removed",
  unrecorded: "not recorded",
} as const satisfies Record<UpdateChange["kind"], string>;

const SERVERS = [
  "JP",
  "Global",
] as const;

export function countKinds(changes: Pick<UpdateChange, "kind">[]) {
  return KINDS.map((kind) => ({
    kind,
    count: changes.filter((change) => change.kind === kind).length,
  }))
    .filter(({ count }) => count > 0)
    .map(({ kind, count }) => `${count} ${KIND_NAMES[kind]}`)
    .join(", ");
}

export function changedServers(changes: UpdateChange[]) {
  return SERVERS.filter((server) =>
    changes.some((change) => change.servers.includes(server)),
  );
}

export function sortChanges(changes: UpdateChange[]) {
  return changes.toSorted(
    (a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind),
  );
}

function printDiffs(diffs: FieldDiff[], verbose: boolean) {
  const listed = verbose ? diffs : diffs.slice(0, LISTED_DIFFS);

  for (const { field, from, to, isShort } of listed.map(describeDiff)) {
    if (isShort) {
      console.log(`      ${field}: ${excerptText(from)} -> ${excerptText(to)}`);
      continue;
    }

    console.log(`      ${field}:`);
    console.log(`        - ${excerptText(from)}`);
    console.log(`        + ${excerptText(to)}`);
  }

  if (listed.length < diffs.length) {
    console.log(`      ... and ${diffs.length - listed.length} more values`);
  }
}

function printChanges(changes: UpdateChange[], verbose: boolean) {
  const sorted = sortChanges(changes);

  for (const change of verbose ? sorted : sorted.slice(0, LISTED_CHANGES)) {
    console.log(
      `  ${KIND_SIGNS[change.kind]} [${change.servers.join(" + ")}] ${change.label}`,
    );

    printDiffs(change.diffs ?? [], verbose);
  }

  if (!verbose && changes.length > LISTED_CHANGES) {
    console.log(
      `  ... and ${changes.length - LISTED_CHANGES} more (--verbose lists them)`,
    );
  }
}

function printStep({ step, plan, error }: PlannedStep, verbose: boolean) {
  if (!plan) {
    console.log(`\n${step.title}: couldn't be checked: ${error}`);
    return;
  }

  const { changes, fullSync, warnings } = plan;

  console.log(
    changes.length > 0
      ? `\n${step.title}: ${countKinds(changes)} (${changedServers(changes).join(", ")})`
      : `\n${step.title}: up to date`,
  );

  printChanges(changes, verbose);

  if (changes.length > 0 && fullSync) {
    console.log(`  Full sync needed: ${fullSync.reason}.`);
  }

  for (const warning of warnings) {
    console.log(`  Warning: ${warning}`);
  }
}

function isQuiet({ plan }: PlannedStep) {
  return plan?.changes.length === 0 && plan.warnings.length === 0;
}

export function printPlan(
  { gameVersion, planned }: UpdateReport,
  verbose: boolean,
) {
  console.log(`JP ${gameVersion.jp}, Global ${gameVersion.global}`);

  for (const step of planned.filter((entry) => !isQuiet(entry))) {
    printStep(step, verbose);
  }

  const upToDate = planned.filter(isQuiet);

  if (upToDate.length > 0) {
    console.log(
      `\nUp to date: ${upToDate.map(({ step }) => step.title).join(", ")}`,
    );
  }
}

function printEnding({ mode, planned, outcomes }: UpdateReport) {
  const hasChanges = planned.some(
    ({ plan }) => plan && plan.changes.length > 0,
  );

  if (mode === "check") {
    if (hasChanges) {
      console.log("\nRun pnpm game-data update to apply the updates.");
    }

    return;
  }

  if (mode === "dry-run") {
    console.log("\nDry run: nothing was saved or uploaded.");
    return;
  }

  if (outcomes.some(({ status }) => status === "applied")) {
    console.log(
      "\nThe site caches game data for an hour: clear it with Admin -> Invalidate DB Cache. New students and items are only recognized in screenshots after the next deployment, which builds their icon templates.",
    );

    return;
  }

  console.log("\nNothing was updated.");
}

export function printResults(report: UpdateReport) {
  const { outcomes, problems } = report;

  if (outcomes.length > 0) {
    console.log("\nResults:");
  }

  for (const { step, status, summary } of outcomes) {
    console.log(`  ${step.title}: ${status === "failed" ? "failed" : summary}`);
  }

  if (problems.length > 0) {
    console.log("\nNeeds attention:");
  }

  for (const problem of problems) {
    console.log(`  - ${problem}`);
  }

  printEnding(report);
}
