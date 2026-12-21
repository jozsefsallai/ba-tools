import { parseArgs } from "node:util";

import {
  resolveAllImageStudents,
  resolveImageStudents,
} from "@/lib/game-data/existing-students.server";
import { AUDIO_DIR, syncAudioAssets } from "./lib/audio-assets";
import { parseSqlcipherKey } from "./lib/mx-data-sync";

const { values } = parseArgs({
  options: {
    "sqlcipher-key": {
      type: "string",
    },
    "global-sqlcipher-key": {
      type: "string",
    },
    "dev-names": {
      type: "string",
    },
    all: {
      type: "boolean",
      default: false,
    },
    "no-students": {
      type: "boolean",
      default: false,
    },
    "no-bgm": {
      type: "boolean",
      default: false,
    },
    "dry-run": {
      type: "boolean",
      default: false,
    },
    fresh: {
      type: "boolean",
      default: false,
    },
    out: {
      type: "string",
      default: AUDIO_DIR,
    },
  },
});

const sqlcipherKey = parseSqlcipherKey(values["sqlcipher-key"]);
const globalSqlcipherKey = parseSqlcipherKey(values["global-sqlcipher-key"]);

const devNames = (values["dev-names"] ?? "")
  .split(",")
  .map((n) => n.trim())
  .filter(Boolean);

if (
  [
    values.all,
    devNames.length > 0,
    values["no-students"],
  ].filter(Boolean).length !== 1
) {
  console.error(
    "Pass one of --dev-names <devName,devName,...>, --all or --no-students.",
  );

  process.exit(1);
}

async function resolveStudents() {
  if (values["no-students"]) {
    return [];
  }

  if (values.all) {
    return resolveAllImageStudents();
  }

  return resolveImageStudents(devNames);
}

const { result, uploaded } = await syncAudioAssets({
  students: await resolveStudents(),
  sqlcipherKey,
  globalSqlcipherKey,
  bgm: !values["no-bgm"],
  outDir: values.out,
  dryRun: values["dry-run"],
  fresh: values.fresh,
});

console.log(
  JSON.stringify(
    {
      gameVersion: result.gameVersion,
      dryRun: values["dry-run"],
      outDir: values.out,
      extracted: result.files.length,
      uploaded: uploaded?.uploaded.length ?? 0,
      unchanged: uploaded?.unchanged.length ?? 0,
      missing: result.missing,
      warnings: result.warnings,
    },
    null,
    2,
  ),
);

process.exit(0);
