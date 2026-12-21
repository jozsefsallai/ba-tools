import { Text, useAnimation } from "ink";

import { COLORS } from "./theme";

const FRAMES = [
  ..."⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏",
];

export function Spinner() {
  const { frame } = useAnimation({
    interval: 80,
  });

  return <Text color={COLORS.accent}>{FRAMES[frame % FRAMES.length]}</Text>;
}
