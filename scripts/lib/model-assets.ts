import { fileURLToPath } from "node:url";

import { CAFE_ASSET_DIR } from "@/lib/cafe-planner/caches";
import type {
  CafeCatalog,
  ExtractCafeResult,
  ExtractStudentModelsResult,
  StudentModelCatalog,
} from "@/lib/game-data/contract";
import {
  createPublishedReader,
  uploadAssets,
} from "@/lib/game-data/upload-assets.server";
import { STUDENT_MODEL_DIR } from "@/lib/student-models";
import { logger } from "./mx-data-sync";

export const CAFE_DIR = fileURLToPath(
  new URL("../../.cache/game-data/cafe", import.meta.url),
);

export const STUDENT_MODELS_DIR = fileURLToPath(
  new URL("../../.cache/game-data/student-models", import.meta.url),
);

async function readPublishedCatalog<Catalog>(
  dir: string,
): Promise<Catalog | null> {
  const catalog = await createPublishedReader()(`${dir}/manifest.json`);

  return catalog && JSON.parse(catalog);
}

export function readPublishedCafe() {
  return readPublishedCatalog<CafeCatalog>(CAFE_ASSET_DIR);
}

export function readPublishedStudentModels() {
  return readPublishedCatalog<StudentModelCatalog>(STUDENT_MODEL_DIR);
}

export async function uploadModels({
  files,
  manifest,
}: Pick<ExtractCafeResult | ExtractStudentModelsResult, "files" | "manifest">) {
  const { uploaded } = await uploadAssets(files, {
    overwrite: false,
    logger,
  });

  // Last, so the site never looks up a file that isn't there yet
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
