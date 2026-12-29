import type { StudentModelCatalog } from "@/lib/game-data/contract";
import { ModelAssets } from "@/lib/model-assets";

export const STUDENT_MODEL_DIR = "v2/models/students";

const STUDENT_MODEL_CACHE = "student-model-assets";
const CATALOG_VERSION = 1;

function assetUrls(
  { students, textures }: StudentModelCatalog,
  assets: ModelAssets<StudentModelCatalog>,
) {
  return [
    ...students.flatMap(({ model, animations }) =>
      [
        model,
        ...Object.values(animations),
      ].flatMap((name) => (name ? assets.url(name, "bin") : [])),
    ),
    ...textures.map((name) => assets.url(name, "webp")),
  ];
}

export const studentModelAssets = new ModelAssets<StudentModelCatalog>({
  dir: STUDENT_MODEL_DIR,
  cacheName: STUDENT_MODEL_CACHE,
  version: CATALOG_VERSION,
  assetUrls,
});
