import { parseArgs } from "node:util";

import {
  resolveAllImageStudents,
  resolveImageStudents,
} from "@/lib/game-data/existing-students.server";
import { IMAGES_DIR, syncImageAssets } from "./lib/image-assets";
import { parseSqlcipherKey } from "./lib/mx-data-sync";

const { values } = parseArgs({
  options: {
    "sqlcipher-key": {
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
    "dry-run": {
      type: "boolean",
      default: false,
    },
    "no-overwrite": {
      type: "boolean",
      default: false,
    },
    "no-spine-sprites": {
      type: "boolean",
      default: false,
    },
    "no-memorial-lobbies": {
      type: "boolean",
      default: false,
    },
    "no-lobby-stills": {
      type: "boolean",
      default: false,
    },
    "all-lobby-stills": {
      type: "boolean",
      default: false,
    },
    "refresh-variants": {
      type: "boolean",
      default: false,
    },
    "all-variants": {
      type: "boolean",
      default: false,
    },
    "render-threads": {
      type: "string",
    },
    fresh: {
      type: "boolean",
      default: false,
    },
    out: {
      type: "string",
      default: IMAGES_DIR,
    },
  },
});

const sqlcipherKey = parseSqlcipherKey(values["sqlcipher-key"]);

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

const { result, stills, uploaded } = await syncImageAssets({
  students: await resolveStudents(),
  sqlcipherKey,
  outDir: values.out,
  dryRun: values["dry-run"],
  overwrite: !values["no-overwrite"],
  fresh: values.fresh,
  spineSprites: !values["no-spine-sprites"],
  memorialLobbies: !values["no-memorial-lobbies"],
  lobbyStills: !values["no-lobby-stills"],
  allLobbyStills: values["all-lobby-stills"],
  refreshVariants: values["refresh-variants"],
  allVariants: values["all-variants"],
  renderThreads:
    values["render-threads"] === undefined
      ? undefined
      : Number(values["render-threads"]),
});

console.log(
  JSON.stringify(
    {
      gameVersion: result.gameVersion,
      dryRun: values["dry-run"],
      outDir: values.out,
      extracted: result.files.length,
      uploaded: uploaded?.uploaded ?? [],
      unchanged: uploaded?.unchanged ?? [],
      lobbyStills: stills?.files.length ?? 0,
      failedLobbyStills: stills?.failed ?? [],
      missing: result.missing,
      warnings: result.warnings,
    },
    null,
    2,
  ),
);

process.exit(0);
