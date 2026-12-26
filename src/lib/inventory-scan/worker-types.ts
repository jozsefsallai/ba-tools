import type { ItemIconCatalog } from "@/lib/inventory-scan/catalog-format";
import type { ScannedScreenshot } from "@/lib/inventory-scan/types";
import type { ScanJobRequest, ScanJobResponse } from "@/lib/scan-worker-pool";

export type InventoryScanRequest =
  | {
      kind: "init";
      catalog: ItemIconCatalog;
      templates: Uint8Array;
    }
  | ScanJobRequest;

export type InventoryScanResult = {
  /** Size the screenshot was scanned at, which the cells' places refer to */
  width: number;
  height: number;
  /** Null when there's no item list in the image */
  screenshot: ScannedScreenshot | null;
  /** The image as scanned, when it was asked for and has an item list */
  image?: Blob;
};

export type InventoryScanResponse = ScanJobResponse<InventoryScanResult>;
