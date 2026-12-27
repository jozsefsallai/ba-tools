import { fileURLToPath } from "node:url";

import { CAFE_ASSET_DIR } from "@/lib/cafe-planner/caches";
import type { CafeCatalog, ExtractCafeResult } from "@/lib/game-data/contract";
import {
  createPublishedReader,
  uploadAssets,
} from "@/lib/game-data/upload-assets.server";
import { logger } from "./mx-data-sync";

export const CAFE_DIR = fileURLToPath(
  new URL("../../.cache/game-data/cafe", import.meta.url),
);

export async function readPublishedCafe(): Promise<CafeCatalog | null> {
  const catalog = await createPublishedReader()(
    `${CAFE_ASSET_DIR}/manifest.json`,
  );

  return catalog && JSON.parse(catalog);
}

export async function uploadCafe({ files, manifest }: ExtractCafeResult) {
  // Files are named after their contents, so the ones already there are the same
  const { uploaded } = await uploadAssets(files, {
    overwrite: false,
    logger,
  });

  // Last, since the planner looks up every file in it
  await uploadAssets(
    [
      manifest,
    ],
    {
      overwrite: true,
    },
  );

  return uploaded.length;
}
