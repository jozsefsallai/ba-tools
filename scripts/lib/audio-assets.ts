import { fileURLToPath } from "node:url";

import type { ExtractAudioAssetsOptions } from "@/lib/game-data/contract";
import {
  createPublishedReader,
  uploadAssets,
} from "@/lib/game-data/upload-assets.server";
import { cacheDir, loadMxDataSync, logger } from "./mx-data-sync";

export const AUDIO_DIR = fileURLToPath(
  new URL("../../.cache/game-data/audio", import.meta.url),
);

type SyncAudioAssetsOptions = Pick<
  ExtractAudioAssetsOptions,
  "students" | "sqlcipherKey" | "globalSqlcipherKey" | "bgm" | "fresh"
> & {
  outDir?: string;
  dryRun?: boolean;
};

export async function syncAudioAssets({
  outDir = AUDIO_DIR,
  dryRun = false,
  ...options
}: SyncAudioAssetsOptions) {
  const { extractAudioAssets } = await loadMxDataSync();

  const result = await extractAudioAssets({
    ...options,
    outDir,
    cacheDir,
    logger,
    readPublished: createPublishedReader(),
  });

  if (dryRun) {
    return {
      result,
      uploaded: null,
    };
  }

  const files = await uploadAssets(result.files, {
    overwrite: true,
    logger,
  });

  // Last, so sources whose files didn't make it aren't marked as published
  const sources = await uploadAssets(
    [
      result.sources,
    ],
    {
      overwrite: true,
    },
  );

  return {
    result,
    uploaded: {
      uploaded: [
        ...files.uploaded,
        ...sources.uploaded,
      ],
      unchanged: [
        ...files.unchanged,
        ...sources.unchanged,
      ],
    },
  };
}
