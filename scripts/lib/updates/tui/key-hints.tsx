import { Box, Text } from "ink";

import { COLORS } from "./theme";

export type KeyHint = [
  key: string,
  action: string,
];

export function KeyHints({ hints }: { hints: KeyHint[] }) {
  return (
    <Box columnGap={3} flexWrap="wrap" flexShrink={0}>
      {hints.map(([key, action]) => (
        <Text key={key}>
          <Text color={COLORS.accent}>{key}</Text>
          <Text dimColor> {action}</Text>
        </Text>
      ))}
    </Box>
  );
}
