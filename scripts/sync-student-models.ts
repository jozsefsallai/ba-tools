import { parseArgs } from "node:util";

import { STUDENT_MODELS_DIR, uploadModels } from "./lib/model-assets";
import {
  cacheDir,
  loadMxDataSync,
  logger,
  parseSqlcipherKey,
} from "./lib/mx-data-sync";

const { values } = parseArgs({
  options: {
    "sqlcipher-key": {
      type: "string",
    },
    "dry-run": {
      type: "boolean",
      default: false,
    },
    out: {
      type: "string",
      default: STUDENT_MODELS_DIR,
    },
  },
});

const { extractStudentModels } = await loadMxDataSync();

const result = await extractStudentModels({
  sqlcipherKey: parseSqlcipherKey(values["sqlcipher-key"]),
  outDir: values.out,
  cacheDir,
  logger,
});

const { students, totalBytes } = result.catalog;

console.log(
  JSON.stringify(
    {
      gameVersion: result.gameVersion,
      dryRun: values["dry-run"],
      outDir: values.out,
      students: students.length,
      animations: students.reduce(
        (sum, { animations }) => sum + Object.keys(animations).length,
        0,
      ),
      files: result.files.length,
      totalBytes,
      uploaded: values["dry-run"] ? 0 : await uploadModels(result),
      warnings: result.warnings,
    },
    null,
    2,
  ),
);

process.exit(0);
