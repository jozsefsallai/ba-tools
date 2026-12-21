import { parseArgs } from "node:util";

import { createUi } from "./lib/updates/create-ui";
import { runUpdates, UPDATE_OPTIONS } from "./lib/updates/run";

const { values } = parseArgs({
  options: UPDATE_OPTIONS,
});

await runUpdates(
  {
    mode: "check",
    values,
  },
  () => createUi(values),
);
