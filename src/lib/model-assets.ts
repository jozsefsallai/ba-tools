import { buildCDNUrl } from "@/lib/url";

type AssetExtension = "bin" | "webp";

type ModelAssetsOptions<Catalog> = {
  dir: string;
  cacheName: string;
  version: number;
  assetUrls: (catalog: Catalog, assets: ModelAssets<Catalog>) => string[];
  isOutdated?: (catalog: Catalog) => boolean;
};

async function store(cache: Cache | null, url: string, response: Response) {
  try {
    await cache?.put(url, response);
  } catch {}
}

async function fetchFresh(url: string) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Failed to load ${url}: ${response.status}`);
  }

  return response;
}

export class ModelAssets<
  Catalog = {
    version: number;
  },
> {
  private catalog: Promise<Catalog> | null = null;

  constructor(private readonly options: ModelAssetsOptions<Catalog>) {}

  url(name: string, extension: AssetExtension) {
    return buildCDNUrl(`${this.options.dir}/${name}.${extension}`);
  }

  // Files are named after their contents, so cached ones never go stale
  async load(name: string, extension: AssetExtension) {
    const url = this.url(name, extension);
    const cache = await this.openCache();
    const cached = await cache?.match(url);

    if (cached) {
      return cached;
    }

    const response = await fetchFresh(url);

    void store(cache, url, response.clone());

    return response;
  }

  loadCatalog() {
    if (!this.catalog) {
      this.catalog = this.readCatalog();

      this.catalog.catch(() => {
        this.catalog = null;
      });
    }

    return this.catalog;
  }

  private get catalogUrl() {
    return buildCDNUrl(`${this.options.dir}/manifest.json`);
  }

  // Private windows can block storage
  private async openCache() {
    try {
      return await caches.open(this.options.cacheName);
    } catch {
      return null;
    }
  }

  private isKnownVersion(catalog: Catalog) {
    const { version } = catalog as {
      version?: number;
    };

    return version === this.options.version;
  }

  private async fetchCatalog(cache: Cache | null) {
    const response = await fetchFresh(this.catalogUrl);
    const catalog = (await response.clone().json()) as Catalog;

    if (!this.isKnownVersion(catalog)) {
      throw new Error(`Unknown catalog version in ${this.options.dir}`);
    }

    await store(cache, this.catalogUrl, response);

    return catalog;
  }

  private async readCachedCatalog(cache: Cache | null) {
    try {
      const cached = await cache?.match(this.catalogUrl);
      const catalog = (await cached?.json()) as Catalog | undefined;

      return catalog && this.isKnownVersion(catalog) ? catalog : null;
    } catch {
      return null;
    }
  }

  private async readCatalog() {
    const cache = await this.openCache();
    const known = await this.readCachedCatalog(cache);

    if (!cache || !known) {
      return this.fetchCatalog(cache);
    }

    if (this.options.isOutdated?.(known)) {
      return this.fetchCatalog(cache).catch(() => known);
    }

    // This visit goes on with the known catalog, and the next one gets the new one
    void this.removeOldAssets(cache, known).catch(() => {});
    void this.fetchCatalog(cache).catch(() => {});

    return known;
  }

  private async removeOldAssets(cache: Cache, catalog: Catalog) {
    const current = new Set([
      ...this.options.assetUrls(catalog, this),
      this.catalogUrl,
    ]);

    for (const request of await cache.keys()) {
      if (!current.has(request.url)) {
        await cache.delete(request);
      }
    }
  }
}
