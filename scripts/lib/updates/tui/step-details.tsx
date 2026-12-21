import { Box, Text } from "ink";
import { useMemo } from "react";

import {
  type DescribedDiff,
  describeDiff,
  type FieldDiff,
} from "../field-diff";
import { KIND_SIGNS, LISTED_DIFFS, sortChanges } from "../report";
import type { GameServer, UpdateChange, UpdatePlan } from "../types";
import { ScrollView } from "./scroll-view";
import type { StepRow } from "./store";
import { COLORS } from "./theme";

// Every line is laid out even when it's out of view, so a full sync's
// thousands of values would make the screen slow.
const CHANGES_WITH_DIFFS = 50;

// Puts the values under the label, which follows the sign and both servers.
const DIFF_INDENT = 14;

const KIND_COLORS = {
  new: COLORS.success,
  changed: COLORS.warning,
  removed: COLORS.error,
  unrecorded: COLORS.warning,
} as const satisfies Record<UpdateChange["kind"], string>;

const SERVER_COLORS = {
  JP: COLORS.accent,
  Global: COLORS.global,
} as const satisfies Record<GameServer, string>;

type ExcerptProps = {
  value: DescribedDiff["from"];
  color: string;
};

type StepDetailsProps = {
  row: StepRow;
  problems: string[];
};

function ServerTag({
  server,
  change,
}: {
  server: GameServer;
  change: UpdateChange;
}) {
  return (
    <Box width={server.length} flexShrink={0}>
      <Text color={SERVER_COLORS[server]}>
        {change.servers.includes(server) ? server : ""}
      </Text>
    </Box>
  );
}

function ChangeLine({ change }: { change: UpdateChange }) {
  return (
    <Box columnGap={1}>
      <Text color={KIND_COLORS[change.kind]}>{KIND_SIGNS[change.kind]}</Text>
      <ServerTag server="JP" change={change} />
      <ServerTag server="Global" change={change} />

      <Box flexGrow={1} flexShrink={1} minWidth={0}>
        <Text wrap="truncate-end">{change.label}</Text>
      </Box>
    </Box>
  );
}

function Excerpt({ value, color }: ExcerptProps) {
  return (
    <>
      <Text dimColor>{value.before}</Text>
      <Text color={color}>{value.changed}</Text>
      <Text dimColor>{value.after}</Text>
    </>
  );
}

function DiffLines({ diff }: { diff: DescribedDiff }) {
  const { field, from, to, isShort } = diff;

  if (isShort) {
    return (
      <Text>
        {field}: <Excerpt value={from} color={COLORS.error} />
        {" → "}
        <Excerpt value={to} color={COLORS.success} />
      </Text>
    );
  }

  return (
    <Box flexDirection="column">
      <Text>{field}:</Text>

      <Text>
        <Text color={COLORS.error}>- </Text>
        <Excerpt value={from} color={COLORS.error} />
      </Text>

      <Text>
        <Text color={COLORS.success}>+ </Text>
        <Excerpt value={to} color={COLORS.success} />
      </Text>
    </Box>
  );
}

function ChangeDiffs({ diffs }: { diffs: FieldDiff[] }) {
  return (
    <Box flexDirection="column" paddingLeft={DIFF_INDENT}>
      {diffs.slice(0, LISTED_DIFFS).map((diff) => (
        <DiffLines key={diff.field} diff={describeDiff(diff)} />
      ))}

      {diffs.length > LISTED_DIFFS && (
        <Text dimColor>and {diffs.length - LISTED_DIFFS} more values</Text>
      )}
    </Box>
  );
}

function PlanDetails({ plan }: { plan: UpdatePlan }) {
  const changes = useMemo(
    () =>
      sortChanges(plan.changes).map((change, i) => ({
        id: `${i}:${change.label}`,
        change,
      })),
    [
      plan,
    ],
  );

  const hidesDiffs = changes
    .slice(CHANGES_WITH_DIFFS)
    .some(({ change }) => change.diffs?.length);

  return (
    <>
      {plan.fullSync && changes.length > 0 && (
        <Text color={COLORS.warning}>
          Full sync needed: {plan.fullSync.reason}.
        </Text>
      )}

      {plan.warnings.map((warning) => (
        <Text key={warning} color={COLORS.warning}>
          {warning}
        </Text>
      ))}

      {changes.map(({ id, change }, i) => (
        <Box key={id} flexDirection="column">
          <ChangeLine change={change} />

          {i < CHANGES_WITH_DIFFS && change.diffs && (
            <ChangeDiffs diffs={change.diffs} />
          )}
        </Box>
      ))}

      {hidesDiffs && (
        <Text dimColor>
          Only the first {CHANGES_WITH_DIFFS} show what changed. Use --verbose
          to print the rest.
        </Text>
      )}

      {changes.length === 0 && <Text dimColor>Nothing changed.</Text>}
    </>
  );
}

function LogLines({ log }: { log: string[] }) {
  return log
    .map((line, i) => ({
      id: `${i}:${line}`,
      line,
    }))
    .map(({ id, line }) => (
      <Text key={id} dimColor wrap="truncate-end">
        {line}
      </Text>
    ));
}

function DetailsBody({ row, problems }: StepDetailsProps) {
  if (row.status === "running") {
    return <LogLines log={row.log} />;
  }

  if (row.outcome && row.outcome.status !== "skipped") {
    const { status, summary } = row.outcome;

    const own = problems.filter((problem) =>
      problem.startsWith(`${row.step.title}: `),
    );

    return (
      <>
        <Text color={status === "failed" ? COLORS.error : COLORS.success}>
          {summary}
        </Text>

        {own.map((problem) => (
          <Text key={problem} color={COLORS.warning}>
            {problem.slice(row.step.title.length + 2)}
          </Text>
        ))}

        <LogLines log={row.log} />
      </>
    );
  }

  if (row.planned?.error) {
    return <Text color={COLORS.error}>{row.planned.error}</Text>;
  }

  return row.planned?.plan ? (
    <PlanDetails plan={row.planned.plan} />
  ) : (
    <Text dimColor>Not checked yet.</Text>
  );
}

export function StepDetails({ row, problems }: StepDetailsProps) {
  return (
    <Box flexDirection="column" flexGrow={1} flexShrink={1} minHeight={0}>
      <Text bold>{row.step.title}</Text>

      <ScrollView
        key={`${row.step.id}:${row.status}`}
        followEnd={row.status === "running"}
      >
        <DetailsBody row={row} problems={problems} />
      </ScrollView>
    </Box>
  );
}
