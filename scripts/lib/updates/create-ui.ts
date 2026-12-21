import { createPlainUi } from "./plain-ui";
import type { UpdateUi } from "./types";

type UiOptions = {
  plain: boolean;
  quiet: boolean;
  verbose: boolean;
};

function canDrawTui() {
  return Boolean(
    process.stdin.isTTY &&
      process.stdout.isTTY &&
      !process.env.CI &&
      process.env.TERM !== "dumb",
  );
}

export async function createUi({
  plain,
  quiet,
  verbose,
}: UiOptions): Promise<UpdateUi> {
  if (plain || quiet || !canDrawTui()) {
    return createPlainUi({
      quiet,
      verbose,
    });
  }

  const { createTui } = await import("./tui/create-tui");

  return createTui({
    verbose,
  });
}
