import { Box, Text, useInput } from "ink";

import { KeyHints } from "./key-hints";
import type { Question } from "./store";
import { COLORS } from "./theme";

type NamesQuestionProps = {
  question: Extract<
    Question,
    {
      kind: "names";
    }
  >;
};

export function NamesQuestion({ question }: NamesQuestionProps) {
  const { student, nameChanges } = question.update;

  useInput((input, key) => {
    if (input === "y" || key.return) {
      question.answer(true);
    } else if (input === "n") {
      question.answer(false);
    }
  });

  return (
    <Box flexDirection="column" flexGrow={1} rowGap={1}>
      <Text bold color={COLORS.accent}>
        {student.name} is out on Global with other names
      </Text>

      <Box flexDirection="column">
        {nameChanges.map(({ field, from, to }) => (
          <Text key={field}>
            <Text dimColor>{field.padEnd(14)}</Text>
            {String(from)} <Text dimColor>→</Text>{" "}
            <Text color={COLORS.success}>{String(to)}</Text>
          </Text>
        ))}
      </Box>

      <KeyHints
        hints={[
          [
            "y/enter",
            "use the official names",
          ],
          [
            "n",
            "keep the current ones",
          ],
        ]}
      />
    </Box>
  );
}
