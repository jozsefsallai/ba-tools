import { CAFE_ASSET_CACHE, CAFE_ASSET_DIR } from "@/lib/cafe-planner/caches";
import type { CafeCatalog } from "@/lib/game-data/contract";
import { ModelAssets } from "@/lib/model-assets";

const CATALOG_VERSION = 1;

function assetUrls(catalog: CafeCatalog, assets: ModelAssets<CafeCatalog>) {
  const models = catalog.pieces.flatMap((piece) =>
    piece.kind === "background"
      ? []
      : [
          piece.models.main,
          piece.models.left,
          piece.models.corner,
        ],
  );

  const movements = catalog.pieces.flatMap(({ rig, interactions = [] }) => [
    rig,
    ...interactions.map(({ asset }) => asset),
  ]);

  const pictures = [
    ...catalog.textures,
    ...catalog.presets.map((preset) => preset.image),
    ...catalog.pieces.flatMap((piece) => [
      piece.icon,
      piece.kind === "background" ? piece.models.main : null,
    ]),
  ];

  return [
    ...[
      ...models,
      ...movements,
    ].flatMap((name) => (name ? assets.url(name, "bin") : [])),
    ...pictures.flatMap((name) => (name ? assets.url(name, "webp") : [])),
  ];
}

export const cafeAssets = new ModelAssets<CafeCatalog>({
  dir: CAFE_ASSET_DIR,
  cacheName: CAFE_ASSET_CACHE,
  version: CATALOG_VERSION,
  assetUrls,
  // Catalogs from before students could use the furniture
  isOutdated: ({ pieces }) => pieces.every(({ interactions }) => !interactions),
});
