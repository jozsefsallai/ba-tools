import { parseArgs } from "node:util";

import { CAFE_DIR, uploadModels } from "./lib/model-assets";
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
    "global-sqlcipher-key": {
      type: "string",
    },
    "dry-run": {
      type: "boolean",
      default: false,
    },
    out: {
      type: "string",
      default: CAFE_DIR,
    },
  },
});

const { extractCafe } = await loadMxDataSync();

const result = await extractCafe({
  sqlcipherKey: parseSqlcipherKey(values["sqlcipher-key"]),
  globalSqlcipherKey: parseSqlcipherKey(values["global-sqlcipher-key"]),
  outDir: values.out,
  cacheDir,
  logger,
});

console.log(
  JSON.stringify(
    {
      gameVersion: result.gameVersion,
      dryRun: values["dry-run"],
      outDir: values.out,
      pieces: result.catalog.pieces.length,
      presets: result.catalog.presets.length,
      files: result.files.length,
      totalBytes: result.catalog.totalBytes,
      uploaded: values["dry-run"] ? 0 : await uploadModels(result),
      warnings: result.warnings,
    },
    null,
    2,
  ),
);

process.exit(0);
