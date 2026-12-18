import { parseArgs } from "node:util";

import {
  resolveAllImageStudents,
  resolveImageStudents,
  resolveSpriteStudents,
} from "@/lib/game-data/existing-students.server";
import { SPRITE_VARIANT_OVERRIDES } from "@/lib/game-data/sprite-variants";
import {
  createPublishedReader,
  uploadAssets,
} from "@/lib/game-data/upload-assets.server";
import { renderLobbyStills } from "./lib/lobby-stills";
import {
  cacheDir,
  loadMxDataSync,
  logger,
  parseSqlcipherKey,
} from "./lib/mx-data-sync";

const root = new URL("../", import.meta.url).pathname;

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
      default: `${root}.cache/game-data/images`,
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

const { extractImageAssets } = await loadMxDataSync();

const spineSprites = !values["no-spine-sprites"];
const memorialLobbies = !values["no-memorial-lobbies"];

const result = await extractImageAssets({
  sqlcipherKey,
  students: await resolveStudents(),
  outDir: values.out,
  cacheDir,
  logger,
  spineSprites,
  memorialLobbies,
  reuseExisting: !values.fresh,
  ...(spineSprites && {
    spriteStudents: await resolveSpriteStudents(),
    spriteVariantOverrides: SPRITE_VARIANT_OVERRIDES,
    readPublished: createPublishedReader(),
    refreshSpriteVariants: values["refresh-variants"],
    allSpriteVariants: values["all-variants"],
  }),
  renderThreads:
    values["render-threads"] === undefined
      ? undefined
      : Number(values["render-threads"]),
});

const stills =
  memorialLobbies && !values["no-lobby-stills"]
    ? await renderLobbyStills({
        files: result.files,
        outDir: values.out,
        all: values["all-lobby-stills"],
        logger,
      })
    : null;

async function upload() {
  const done = await uploadAssets(result.files, {
    overwrite: !values["no-overwrite"],
    logger,
  });

  if (!stills?.manifest) {
    return done;
  }

  // A new still replaces the old one whatever `--no-overwrite` says, and the
  // manifest goes last, so it never lists a still that isn't there yet.
  for (const files of [
    stills.files,
    [
      stills.manifest,
    ],
  ]) {
    const stillsDone = await uploadAssets(files, {
      overwrite: true,
      logger,
    });

    done.uploaded.push(...stillsDone.uploaded);
    done.unchanged.push(...stillsDone.unchanged);
  }

  return done;
}

const uploaded = values["dry-run"] ? null : await upload();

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
