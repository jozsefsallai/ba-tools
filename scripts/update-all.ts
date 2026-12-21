import { parseArgs } from "node:util";

import { createUi } from "./lib/updates/create-ui";
import { runUpdates, UPDATE_OPTIONS } from "./lib/updates/run";

const { values } = parseArgs({
  options: {
    ...UPDATE_OPTIONS,
    "dry-run": {
      type: "boolean",
      default: false,
    },
    yes: {
      type: "boolean",
      default: false,
    },
  },
});

await runUpdates(
  {
    mode: values["dry-run"] ? "dry-run" : "update",
    values,
    acceptAll: values.yes,
  },
  () => createUi(values),
);
