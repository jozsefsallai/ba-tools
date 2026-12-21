import { Box, Text, useAnimation } from "ink";

import { changedServers, countKinds } from "../report";
import { Spinner } from "./spinner";
import type { StepRow } from "./store";
import { COLORS } from "./theme";

const TITLE_WIDTH = 18;

type StepListProps = {
  rows: StepRow[];
  selectedId: string;
  isChoosing: boolean;
};

type StepLineProps = {
  row: StepRow;
  isSelected: boolean;
  isChoosing: boolean;
};

type Note = {
  text: string;
  color?: string;
};

export function hasChanges({ planned }: StepRow) {
  return (planned?.plan?.changes.length ?? 0) > 0;
}

function elapsed(startedAt: number) {
  const seconds = Math.floor((Date.now() - startedAt) / 1000);
  const minutes = Math.floor(seconds / 60);

  return minutes > 0 ? `${minutes}m ${seconds % 60}s` : `${seconds}s`;
}

function choiceNote({ choice, planned }: StepRow): Note {
  const fullSync = planned?.plan?.fullSync;

  if (choice === null) {
    return {
      text: "full sync: choose with space",
      color: COLORS.warning,
    };
  }

  if (choice === "skip") {
    return {
      text: "skip",
    };
  }

  if (choice === "fallback") {
    return {
      text: `sync ${fullSync?.fallback?.label}`,
      color: COLORS.success,
    };
  }

  return {
    text: fullSync ? "full sync" : "update",
    color: COLORS.success,
  };
}

function outcomeNote({ outcome }: StepRow): Note {
  if (outcome?.status === "failed") {
    return {
      text: "failed",
      color: COLORS.error,
    };
  }

  return {
    text: outcome?.summary ?? "",
  };
}

function planNote({ planned }: StepRow): Note {
  if (!planned?.plan) {
    return {
      text: "couldn't be checked",
      color: COLORS.error,
    };
  }

  const { changes, fullSync } = planned.plan;

  if (changes.length === 0) {
    return {
      text: "up to date",
    };
  }

  const servers = changedServers(changes).join(" + ");

  return {
    text: `${countKinds(changes)} on ${servers}${fullSync ? ", full sync" : ""}`,
    color: COLORS.warning,
  };
}

function stepNote(row: StepRow, isChoosing: boolean): Note {
  if (row.status === "running") {
    return {
      text: `${elapsed(row.startedAt)}  ${row.log.at(-1) ?? ""}`,
    };
  }

  if (row.status === "done") {
    return outcomeNote(row);
  }

  if (row.status === "waiting") {
    return {
      text: row.planned ? "waiting" : "",
    };
  }

  return isChoosing && hasChanges(row) ? choiceNote(row) : planNote(row);
}

function StepIcon({ row, isChoosing }: Omit<StepLineProps, "isSelected">) {
  if (row.status === "running") {
    return <Spinner />;
  }

  if (row.status === "waiting") {
    return <Text dimColor>·</Text>;
  }

  if (row.outcome?.status === "failed" || (row.planned && !row.planned.plan)) {
    return <Text color={COLORS.error}>✗</Text>;
  }

  if (row.outcome?.status === "skipped") {
    return <Text dimColor>-</Text>;
  }

  if (row.outcome || !hasChanges(row)) {
    return <Text color={COLORS.success}>✓</Text>;
  }

  if (isChoosing && row.choice === null) {
    return <Text color={COLORS.warning}>?</Text>;
  }

  if (isChoosing && row.choice === "skip") {
    return <Text dimColor>-</Text>;
  }

  return <Text color={COLORS.warning}>●</Text>;
}

function StepLine({ row, isSelected, isChoosing }: StepLineProps) {
  // Keeps the elapsed time going while nothing is logged
  useAnimation({
    interval: 1000,
    isActive: row.status === "running",
  });

  const { text, color } = stepNote(row, isChoosing);

  return (
    <Box columnGap={1}>
      <Text color={COLORS.accent}>{isSelected ? "›" : " "}</Text>

      <Box width={1} flexShrink={0}>
        <StepIcon row={row} isChoosing={isChoosing} />
      </Box>

      <Box width={TITLE_WIDTH} flexShrink={0}>
        <Text bold={isSelected} dimColor={row.status === "waiting"}>
          {row.step.title}
        </Text>
      </Box>

      <Box flexGrow={1} flexShrink={1} minWidth={0}>
        <Text color={color} dimColor={!color} wrap="truncate-end">
          {text}
        </Text>
      </Box>
    </Box>
  );
}

export function StepList({ rows, selectedId, isChoosing }: StepListProps) {
  return (
    <Box flexDirection="column" flexShrink={0} width="100%">
      {rows.map((row) => (
        <StepLine
          key={row.step.id}
          row={row}
          isSelected={row.step.id === selectedId}
          isChoosing={isChoosing}
        />
      ))}
    </Box>
  );
}
