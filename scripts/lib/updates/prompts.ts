import { createInterface, type Interface } from "node:readline/promises";

type AskOptions = {
  defaultValue?: string;
  /** Returns what's wrong with the answer, or `null` when it's fine. */
  validate?: (answer: string) => string | null;
};

let prompter: Interface | null = null;

export function canPrompt() {
  return Boolean(process.stdin.isTTY && process.stderr.isTTY);
}

function getPrompter() {
  if (!prompter) {
    prompter = createInterface({
      input: process.stdin,
      output: process.stderr,
    });

    // Ctrl+C or Ctrl+D while a question is open: nothing has been saved yet
    prompter.on("SIGINT", cancel);
    prompter.on("close", cancel);
  }

  return prompter;
}

function cancel() {
  console.error("\nCancelled.");
  process.exit(130);
}

export function closePrompts() {
  prompter?.off("close", cancel);
  prompter?.close();
  prompter = null;
}

export async function ask(
  question: string,
  { defaultValue = "", validate }: AskOptions = {},
): Promise<string> {
  const hint = defaultValue ? ` [${defaultValue}]` : "";

  while (true) {
    const answer =
      (await getPrompter().question(`${question}${hint}: `)).trim() ||
      defaultValue;

    const problem = validate?.(answer);

    if (!problem) {
      return answer;
    }

    console.error(`  ${problem}`);
  }
}

export async function confirm(question: string, defaultValue: boolean) {
  const answer = await ask(`${question} (${defaultValue ? "Y/n" : "y/N"})`, {
    validate: (value) =>
      /^(y|yes|n|no|)$/i.test(value) ? null : "Answer y or n.",
  });

  return answer ? /^y/i.test(answer) : defaultValue;
}
