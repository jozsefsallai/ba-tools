import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import type {
  ExtractedImage,
  ExtractImageAssetsResult,
  ImageSources,
  ImageStudent,
} from "@/lib/game-data/contract";
import { resolveSpriteStudents } from "@/lib/game-data/existing-students.server";
import { SPRITE_VARIANT_OVERRIDES } from "@/lib/game-data/sprite-variants";
import {
  createPublishedReader,
  type UploadAssetsResult,
  uploadAssets,
} from "@/lib/game-data/upload-assets.server";
import { type LobbyStillsResult, renderLobbyStills } from "./lobby-stills";
import { cacheDir, loadMxDataSync, logger } from "./mx-data-sync";

export const IMAGES_DIR = fileURLToPath(
  new URL("../../.cache/game-data/images", import.meta.url),
);

type SyncImageAssetsOptions = {
  students: ImageStudent[];
  sqlcipherKey?: string;
  outDir?: string;
  dryRun?: boolean;
  overwrite?: boolean;
  fresh?: boolean;
  spineSprites?: boolean;
  memorialLobbies?: boolean;
  lobbyStills?: boolean;
  allLobbyStills?: boolean;
  refreshVariants?: boolean;
  allVariants?: boolean;
  renderThreads?: number;
};

// Students whose still couldn't be rendered count as changed on the next check
async function dropFailedStills(sources: ExtractedImage, failed: string[]) {
  if (failed.length === 0) {
    return;
  }

  const recorded = JSON.parse(
    await readFile(sources.path, "utf8"),
  ) as ImageSources;

  for (const studentId of failed) {
    delete recorded.students[studentId];
  }

  await writeFile(sources.path, JSON.stringify(recorded));
}

async function upload(
  result: ExtractImageAssetsResult,
  stills: LobbyStillsResult | null,
  overwrite: boolean,
): Promise<UploadAssetsResult> {
  const done = await uploadAssets(result.files, {
    overwrite,
    logger,
  });

  // A new still replaces the old one whatever `--no-overwrite` says. The still
  // manifest and then the sources go last, so neither lists something that
  // isn't there yet.
  const batches = [
    stills?.manifest ? stills.files : [],
    stills?.manifest ?? [],
    result.sources ?? [],
  ]
    .map((batch) =>
      [
        batch,
      ].flat(),
    )
    .filter((batch) => batch.length > 0);

  for (const files of batches) {
    const batch = await uploadAssets(files, {
      overwrite: true,
      logger,
    });

    done.uploaded.push(...batch.uploaded);
    done.unchanged.push(...batch.unchanged);
  }

  return done;
}

export async function syncImageAssets({
  students,
  sqlcipherKey,
  outDir = IMAGES_DIR,
  dryRun = false,
  overwrite = true,
  fresh = false,
  spineSprites = true,
  memorialLobbies = true,
  lobbyStills = true,
  allLobbyStills = false,
  refreshVariants = false,
  allVariants = false,
  renderThreads,
}: SyncImageAssetsOptions) {
  const { extractImageAssets } = await loadMxDataSync();

  const result = await extractImageAssets({
    sqlcipherKey,
    students,
    outDir,
    cacheDir,
    logger,
    spineSprites,
    memorialLobbies,
    reuseExisting: !fresh,
    ...(spineSprites && {
      spriteStudents: await resolveSpriteStudents(),
      spriteVariantOverrides: SPRITE_VARIANT_OVERRIDES,
      readPublished: createPublishedReader(),
      refreshSpriteVariants: refreshVariants,
      allSpriteVariants: allVariants,
      // Only a run that publishes everything can say what's published
      recordSources: memorialLobbies && lobbyStills && overwrite,
    }),
    renderThreads,
  });

  const stills =
    memorialLobbies && lobbyStills
      ? await renderLobbyStills({
          files: result.files,
          outDir,
          all: allLobbyStills,
          logger,
        })
      : null;

  if (result.sources && stills) {
    await dropFailedStills(result.sources, stills.failed);
  }

  return {
    result,
    stills,
    uploaded: dryRun ? null : await upload(result, stills, overwrite),
  };
}
