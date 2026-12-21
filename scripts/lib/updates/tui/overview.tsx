import { Box, Text, useInput, useWindowSize } from "ink";
import { useState } from "react";

import type { StepChoice } from "../types";
import { type KeyHint, KeyHints } from "./key-hints";
import { StepDetails } from "./step-details";
import { hasChanges, StepList } from "./step-list";
import type { StepRow, TuiState, TuiStore } from "./store";
import { COLORS } from "./theme";

const WIDE_COLUMNS = 130;

const LIST_WIDTH = 66;

type OverviewProps = {
  state: TuiState;
  store: TuiStore;
};

function choicesOf({ planned }: StepRow): StepChoice[] {
  return planned?.plan?.fullSync?.fallback
    ? [
        "full",
        "fallback",
        "skip",
      ]
    : [
        "full",
        "skip",
      ];
}

function hintsFor({ question }: TuiState): KeyHint[] {
  const browse: KeyHint = [
    "↑↓",
    "step",
  ];

  if (question?.kind === "choices") {
    return [
      browse,
      [
        "space",
        "change",
      ],
      [
        "enter",
        "start",
      ],
      [
        "q",
        "quit without updating",
      ],
    ];
  }

  return question?.kind === "close" || question?.kind === "offer"
    ? [
        browse,
        [
          "q",
          "quit",
        ],
      ]
    : [
        browse,
        [
          "ctrl+c",
          "stop",
        ],
      ];
}

function headline({ mode, phase, question, rows }: TuiState) {
  const changed = rows.filter(hasChanges).length;
  const failed = rows.filter((row) => row.planned?.error).length;

  if (question?.kind === "choices") {
    return "Choose what to update";
  }

  if (phase === "applying") {
    return "Updating";
  }

  if (phase === "checking") {
    return "Checking JP and Global for updates";
  }

  if (mode === "update" && rows.some((row) => row.outcome)) {
    return "Done";
  }

  if (changed === 0 && failed > 0) {
    return `${failed} of ${rows.length} couldn't be checked`;
  }

  if (changed === 0) {
    return "Everything is up to date";
  }

  return mode === "dry-run"
    ? "Dry run: nothing was saved"
    : `${changed} of ${rows.length} have updates`;
}

/** The step to show until one is picked: the running one, then what changed. */
function defaultStep({ rows, activeId, question }: TuiState) {
  const undecided =
    question?.kind === "choices" &&
    rows.find((row) => hasChanges(row) && row.choice === null);

  return (
    rows.find((row) => row.step.id === activeId) ||
    undecided ||
    rows.find((row) => row.outcome?.status === "failed") ||
    rows.find(hasChanges) ||
    rows[0]
  );
}

export function Overview({ state, store }: OverviewProps) {
  const { columns } = useWindowSize();

  const [pickedId, setPickedId] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const { rows, question, gameVersion, problems } = state;

  const selected =
    rows.find((row) => row.step.id === pickedId) ?? defaultStep(state);

  const isWide = columns >= WIDE_COLUMNS;

  function move(offset: number) {
    const index = rows.indexOf(selected) + offset;

    setPickedId(rows[(index + rows.length) % rows.length].step.id);
    setNote("");
  }

  // The store rather than `rows`: keys can arrive faster than the renders
  function currentRows() {
    return store.getState().rows;
  }

  function changeChoice() {
    if (!hasChanges(selected)) {
      return;
    }

    const options = choicesOf(selected);

    const choice = currentRows().find(
      (row) => row.step.id === selected.step.id,
    )?.choice;

    const index = choice ? options.indexOf(choice) : -1;

    setPickedId(selected.step.id);
    setNote("");

    store.updateRow(selected.step.id, {
      choice: options[(index + 1) % options.length],
    });
  }

  function start(answer: (choices: Map<string, StepChoice>) => void) {
    const changed = currentRows().filter(hasChanges);
    const undecided = changed.find((row) => row.choice === null);

    if (undecided) {
      setPickedId(undecided.step.id);
      setNote(
        `${undecided.step.title} needs a full sync. Press space to choose whether to run it.`,
      );

      return;
    }

    setPickedId(null);

    answer(
      new Map(
        changed.map((row) => [
          row.step.id,
          row.choice ?? "skip",
        ]),
      ),
    );
  }

  useInput((input, key) => {
    if (key.upArrow || input === "k") {
      move(-1);
    } else if (key.downArrow || input === "j") {
      move(1);
    } else if (question?.kind === "close" && (input === "q" || key.escape)) {
      question.answer();
    } else if (question?.kind === "offer") {
      if (input === "u") {
        setPickedId(null);
        question.answer(true);
      } else if (input === "q" || key.escape) {
        question.answer(false);
      }
    } else if (question?.kind === "choices") {
      if (input === " ") {
        changeChoice();
      } else if (key.return) {
        start(question.answer);
      } else if (input === "q" || key.escape) {
        question.answer(new Map());
      }
    }
  });

  if (!selected) {
    return null;
  }

  const general = problems.filter(
    (problem) => !rows.some((row) => problem.startsWith(row.step.title)),
  );

  return (
    <Box flexDirection="column" flexGrow={1} minHeight={0} rowGap={1}>
      <Box justifyContent="space-between" flexShrink={0}>
        <Text bold color={COLORS.accent}>
          {headline(state)}
        </Text>

        {gameVersion && (
          <Text dimColor>
            JP {gameVersion.jp} Global {gameVersion.global}
          </Text>
        )}
      </Box>

      <Box
        flexDirection={isWide ? "row" : "column"}
        flexGrow={1}
        flexShrink={1}
        minHeight={0}
        columnGap={3}
        rowGap={1}
      >
        <Box width={isWide ? LIST_WIDTH : undefined} flexShrink={0}>
          <StepList
            rows={rows}
            selectedId={selected.step.id}
            isChoosing={question?.kind === "choices"}
          />
        </Box>

        <StepDetails row={selected} problems={problems} />
      </Box>

      {general.map((problem) => (
        <Text key={problem} color={COLORS.warning}>
          {problem}
        </Text>
      ))}

      {note && <Text color={COLORS.warning}>{note}</Text>}

      <Box columnGap={3} flexShrink={0}>
        {question?.kind === "offer" && (
          <Text bold inverse color={COLORS.accent}>
            {" Press u to update everything "}
          </Text>
        )}

        <KeyHints hints={hintsFor(state)} />
      </Box>
    </Box>
  );
}
