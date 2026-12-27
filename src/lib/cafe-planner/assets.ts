import { CAFE_ASSET_CACHE, CAFE_ASSET_DIR } from "@/lib/cafe-planner/caches";
import type { CafeCatalog } from "@/lib/game-data/contract";
import { buildCDNUrl } from "@/lib/url";

const CATALOG_VERSION = 1;

type AssetExtension = "bin" | "webp";

let catalogPromise: Promise<CafeCatalog> | null = null;

export function cafeAssetUrl(name: string, extension: AssetExtension) {
  return buildCDNUrl(`${CAFE_ASSET_DIR}/${name}.${extension}`);
}

function catalogUrl() {
  return buildCDNUrl(`${CAFE_ASSET_DIR}/manifest.json`);
}

// Storage can be blocked (private windows) or full; everything still works
// without it, just not offline
async function openCache() {
  try {
    return await caches.open(CAFE_ASSET_CACHE);
  } catch {
    return null;
  }
}

async function store(cache: Cache | null, url: string, response: Response) {
  try {
    await cache?.put(url, response);
  } catch {}
}

async function fetchFresh(url: string, init?: RequestInit) {
  const response = await fetch(url, init);

  if (!response.ok) {
    throw new Error(`Failed to load ${url}: ${response.status}`);
  }

  return response;
}

// Files are named after their contents, so cached ones never go stale
export async function loadCafeAsset(name: string, extension: AssetExtension) {
  const url = cafeAssetUrl(name, extension);
  const cache = await openCache();
  const cached = await cache?.match(url);

  if (cached) {
    return cached;
  }

  const response = await fetchFresh(url);

  void store(cache, url, response.clone());

  return response;
}

function catalogAssetUrls(catalog: CafeCatalog) {
  const models = catalog.pieces.flatMap((piece) =>
    piece.kind === "background"
      ? []
      : [
          piece.models.main,
          piece.models.left,
          piece.models.corner,
        ],
  );

  const pictures = [
    ...catalog.textures,
    ...catalog.presets.map((preset) => preset.image),
    ...catalog.pieces.flatMap((piece) => [
      piece.icon,
      piece.kind === "background" ? piece.models.main : null,
    ]),
  ];

  return [
    ...new Set([
      ...models.flatMap((name) => (name ? cafeAssetUrl(name, "bin") : [])),
      ...pictures.flatMap((name) => (name ? cafeAssetUrl(name, "webp") : [])),
    ]),
  ];
}

async function removeOldAssets(cache: Cache, catalog: CafeCatalog) {
  const current = new Set([
    ...catalogAssetUrls(catalog),
    catalogUrl(),
  ]);

  for (const request of await cache.keys()) {
    if (!current.has(request.url)) {
      await cache.delete(request);
    }
  }
}

async function fetchCatalog(cache: Cache | null) {
  const response = await fetchFresh(catalogUrl());
  const catalog = (await response.clone().json()) as CafeCatalog;

  if (catalog.version !== CATALOG_VERSION) {
    throw new Error(`Unknown cafe catalog version ${catalog.version}`);
  }

  await store(cache, catalogUrl(), response);

  return catalog;
}

async function readCachedCatalog(cache: Cache | null) {
  try {
    const cached = await cache?.match(catalogUrl());
    const catalog = (await cached?.json()) as CafeCatalog | undefined;

    return catalog?.version === CATALOG_VERSION ? catalog : null;
  } catch {
    return null;
  }
}

async function readCatalog() {
  const cache = await openCache();
  const known = await readCachedCatalog(cache);

  if (!cache || !known) {
    return fetchCatalog(cache);
  }

  // Before fetching the new catalog, whose files aren't the ones used now
  void removeOldAssets(cache, known).catch(() => {});

  // What's new shows up on the next visit
  void fetchCatalog(cache).catch(() => {});

  return known;
}

export function loadCafeCatalog() {
  if (!catalogPromise) {
    catalogPromise = readCatalog();

    catalogPromise.catch(() => {
      catalogPromise = null;
    });
  }

  return catalogPromise;
}
