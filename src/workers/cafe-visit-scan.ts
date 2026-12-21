import { scanCafeVisitScreenshot } from "@/lib/cafe-visit-scan/scan";
import type { PortraitTemplates } from "@/lib/cafe-visit-scan/types";
import type {
  CafeVisitScanRequest,
  CafeVisitScanResponse,
} from "@/lib/cafe-visit-scan/worker-types";

const MIN_WIDTH = 1600;
const MAX_WIDTH = 2400;

let templates: PortraitTemplates | undefined;

async function scan(file: Blob) {
  if (!templates) {
    throw new Error("The scanner is not initialized");
  }

  const bitmap = await createImageBitmap(file);

  const scale =
    Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, bitmap.width)) / bitmap.width;

  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = new OffscreenCanvas(width, height);

  const context = canvas.getContext("2d", {
    willReadFrequently: true,
  });

  if (!context) {
    throw new Error("Canvas rendering unavailable");
  }

  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return scanCafeVisitScreenshot(
    {
      width,
      height,
      pixels: context.getImageData(0, 0, width, height).data,
    },
    templates,
  );
}

self.onmessage = async ({ data }: MessageEvent<CafeVisitScanRequest>) => {
  if (data.kind === "init") {
    templates = data.templates;

    return;
  }

  try {
    self.postMessage({
      id: data.id,
      result: await scan(data.file),
    } satisfies CafeVisitScanResponse);
  } catch (error) {
    self.postMessage({
      id: data.id,
      error: error instanceof Error ? error.message : "Scan failed",
    } satisfies CafeVisitScanResponse);
  }
};
