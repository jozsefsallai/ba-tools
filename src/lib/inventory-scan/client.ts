import { loadItemIconCatalog } from "@/lib/inventory-scan/catalog";
import type { ItemIconCatalog } from "@/lib/inventory-scan/catalog-format";
import type {
  InventoryScanRequest,
  InventoryScanResult,
} from "@/lib/inventory-scan/worker-types";
import { type ScanImage, ScanWorkerPool } from "@/lib/scan-worker-pool";

export class InventoryScanClient {
  private loading: Promise<ItemIconCatalog> | null = null;
  private pool = new ScanWorkerPool<InventoryScanResult>();

  /** Loads the icons once. A failed attempt can be repeated. */
  load() {
    this.loading ??= this.start().catch((error) => {
      this.loading = null;
      throw error;
    });

    return this.loading;
  }

  private async start() {
    const { catalog, templates } = await loadItemIconCatalog();

    this.pool.start({
      createWorker: () =>
        new Worker(new URL("../../workers/inventory-scan.ts", import.meta.url)),
      init: {
        kind: "init",
        catalog,
        templates,
      } satisfies InventoryScanRequest,
      onCrash: () => {
        this.loading = null;
      },
    });

    return catalog;
  }

  /** Scans a screenshot, or a frame of a video, which this takes over. */
  async scan(
    file: ScanImage,
    {
      keepImage = false,
    }: {
      keepImage?: boolean;
    } = {},
  ) {
    try {
      await this.load();
    } catch (error) {
      if (file instanceof ImageBitmap) {
        file.close();
      }

      throw error;
    }

    return this.pool.scan(file, keepImage);
  }

  dispose() {
    this.pool.dispose();
  }
}
