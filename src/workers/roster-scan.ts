import { loadDigitFonts, loadNameFont } from "@/lib/roster-scan/fonts";
import {
  buildGearTemplates,
  type GearTemplates,
} from "@/lib/roster-scan/gear-icons";
import { scanRosterScreenshot } from "@/lib/roster-scan/scan";
import type { StudentEquipment, StudentNames } from "@/lib/roster-scan/types";
import type {
  RosterScanRequest,
  RosterScanResponse,
  RosterScanResult,
} from "@/lib/roster-scan/worker-types";
import type { ScanImage } from "@/lib/scan-worker-pool";

const MAX_WIDTH = 2400;

// A recording has a frame to keep for each student, so they're kept small
const KEPT_WIDTH = 1600;
const KEPT_QUALITY = 0.85;

let names: StudentNames | undefined;
let equipment: StudentEquipment = {};
let gearTemplates: GearTemplates = new Map();
let origin = "";

function draw(image: ImageBitmap | OffscreenCanvas, maxWidth: number) {
  const scale = Math.min(maxWidth, image.width) / image.width;
  const width = Math.round(image.width * scale);
  const height = Math.round(image.height * scale);
  const canvas = new OffscreenCanvas(width, height);

  const context = canvas.getContext("2d", {
    willReadFrequently: true,
  });

  if (!context) {
    throw new Error("Canvas rendering unavailable");
  }

  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, width, height);

  return {
    canvas,
    context,
  };
}

async function drawFile(file: ScanImage) {
  const bitmap =
    file instanceof ImageBitmap ? file : await createImageBitmap(file);

  try {
    return draw(bitmap, MAX_WIDTH);
  } finally {
    bitmap.close();
  }
}

async function scan(
  file: ScanImage,
  keepImage: boolean,
): Promise<RosterScanResult> {
  const studentNames = names;

  if (!studentNames) {
    throw new Error("The scanner is not initialized");
  }

  const { canvas, context } = await drawFile(file);
  const { width, height } = canvas;

  await loadDigitFonts(origin);

  const result = await scanRosterScreenshot(
    {
      width,
      height,
      pixels: context.getImageData(0, 0, width, height).data,
    },
    async (language) => {
      await loadNameFont(origin, language);

      return studentNames[language];
    },
    {
      equipment,
      templates: gearTemplates,
    },
  );

  return {
    scan: result,
    image:
      keepImage && result
        ? await draw(canvas, KEPT_WIDTH).canvas.convertToBlob({
            type: "image/jpeg",
            quality: KEPT_QUALITY,
          })
        : undefined,
  };
}

self.onmessage = async ({ data }: MessageEvent<RosterScanRequest>) => {
  if (data.kind === "init") {
    names = data.names;
    equipment = data.equipment;
    gearTemplates = buildGearTemplates(data.gearIcons);
    origin = data.origin;

    return;
  }

  try {
    self.postMessage({
      id: data.id,
      result: await scan(data.file, data.keepImage),
    } satisfies RosterScanResponse);
  } catch (error) {
    self.postMessage({
      id: data.id,
      error: error instanceof Error ? error.message : "Scan failed",
    } satisfies RosterScanResponse);
  }
};
