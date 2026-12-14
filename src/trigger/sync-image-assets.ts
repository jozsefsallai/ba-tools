import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { logger, type Task, task } from "@trigger.dev/sdk";
import {
  resolveImageStudents,
  resolveSpriteStudents,
} from "../lib/game-data/existing-students.server";
import { SPRITE_VARIANT_OVERRIDES } from "../lib/game-data/sprite-variants";
import {
  createPublishedReader,
  uploadAssets,
} from "../lib/game-data/upload-assets.server";
import { loadMxDataSync } from "./lib/mx-data-sync";
import { retryOnLargerMachine } from "./lib/retry";
import { type SyncImageAssetsPayload, syncImageAssetsPayload } from "./schemas";

export type SyncImageAssetsResult = {
  gameVersion: string;
  dryRun: boolean;
  extracted: string[];
  uploaded: string[];
  unchanged: string[];
  missing: string[];
  warnings: string[];
};

export const syncImageAssetsTask: Task<
  "sync-image-assets",
  SyncImageAssetsPayload,
  SyncImageAssetsResult
> = task({
  id: "sync-image-assets",
  // One student's sprites and memorial lobby take over 1 GB to render.
  machine: "medium-2x",
  retry: retryOnLargerMachine("large-1x"),
  run: async (payload: SyncImageAssetsPayload, { ctx }) => {
    const {
      sqlcipherKey,
      devNames,
      dryRun,
      overwrite,
      spineSprites,
      memorialLobbies,
      refreshSpriteVariants,
    } = syncImageAssetsPayload.parse(payload);

    const { extractImageAssets } = await loadMxDataSync();

    const workDir = await mkdtemp(join(tmpdir(), "mx-data-sync-"));

    const result = await extractImageAssets({
      sqlcipherKey,
      students: await resolveImageStudents(devNames),
      outDir: join(workDir, "images"),
      cacheDir: join(workDir, "cache"),
      logger,
      spineSprites,
      memorialLobbies,
      renderThreads: Math.floor(ctx.machine?.cpu ?? 1) - 1,
      // A student at a time per 2 GB (they render at about 1.2 GB, 1.5 GB for two)
      concurrency: Math.max(1, Math.floor((ctx.machine?.memory ?? 2) / 2)),
      ...(spineSprites && {
        spriteStudents: await resolveSpriteStudents(),
        spriteVariantOverrides: SPRITE_VARIANT_OVERRIDES,
        readPublished: createPublishedReader(),
        refreshSpriteVariants,
      }),
    });

    const upload = dryRun
      ? {
          uploaded: [],
          unchanged: [],
        }
      : await uploadAssets(result.files, {
          overwrite,
          logger,
        });

    return {
      gameVersion: result.gameVersion,
      dryRun,
      extracted: result.files.map((f) => f.key),
      uploaded: upload.uploaded,
      unchanged: upload.unchanged,
      missing: result.missing,
      warnings: result.warnings,
    };
  },
});
