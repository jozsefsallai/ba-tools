export function requireGlobal(
  global: string | null,
  warnings: string[],
): asserts global is string {
  if (global === null) {
    throw new Error(
      `Global's files couldn't be read, and saving without them would lose its data. ${warnings.join(" ")}`.trim(),
    );
  }
}
