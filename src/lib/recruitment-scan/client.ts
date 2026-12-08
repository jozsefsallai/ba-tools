import { createWorker, type Worker as OcrWorker, OEM, PSM } from "tesseract.js";
import { loadPvpIconCatalog } from "@/lib/pvp/icon-matcher";
import { getPvpOcrAssetBaseUrl } from "@/lib/pvp/ocr-asset-url";
import assets from "@/lib/pvp/ocr-assets.json";
import { HARD_PITY, type RecruitmentKind } from "@/lib/recruitment";
import { cutNumber } from "@/lib/recruitment-scan/number";
import type {
  PixelImage,
  RecruitmentScreenshotScan,
  Region,
  ScannedCard,
} from "@/lib/recruitment-scan/types";
import type {
  RecruitmentScanRequest,
  RecruitmentScanResponse,
} from "@/lib/recruitment-scan/worker-types";

// The numbers are short and in the game's font, so no dictionary helps
const OCR_CONFIG = {
  load_system_dawg: "0",
  load_freq_dawg: "0",
  load_number_dawg: "0",
  load_punc_dawg: "0",
  load_bigram_dawg: "0",
  load_unambig_dawg: "0",
};

// Text is read at this height, with white around it
const TEXT_HEIGHT = 64;
const TEXT_PADDING = 16;

const MIN_CONFIDENCE = 50;

// How far a charge that's read can be from what the bar's fill shows
const CHARGE_TOLERANCE = 10;
const CHARGE_TOLERANCE_SHARE = 0.15;

/** What a screenshot of the recruitment results says. */
export type ScreenshotReading = {
  cards: ScannedCard[];
  kind: RecruitmentKind | null;
  mileage: number | null;
  /** The banner type's charge after the recruitment */
  charge: number | null;
  /** Whether the charge is measured off the bar, and can be off by a few */
  chargeApproximate: boolean;
  bannerStudentId: string | null;
  /** Where the charge and the mileage are on the screenshot */
  chargeRegion: Region | null;
  mileageRegion: Region | null;
};

type Job = {
  resolve: (scan: RecruitmentScreenshotScan | null) => void;
  reject: (error: Error) => void;
};

function canceled() {
  return new DOMException("Scan canceled", "AbortError");
}

function drawText(image: PixelImage) {
  const source = document.createElement("canvas");
  source.width = image.width;
  source.height = image.height;

  const scale = TEXT_HEIGHT / image.height;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale) + TEXT_PADDING * 2;
  canvas.height = TEXT_HEIGHT + TEXT_PADDING * 2;

  const sourceContext = source.getContext("2d");
  const context = canvas.getContext("2d");

  if (!sourceContext || !context) {
    throw new Error("Canvas rendering unavailable");
  }

  const data = sourceContext.createImageData(image.width, image.height);
  data.data.set(image.pixels);
  sourceContext.putImageData(data, 0, 0);

  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(
    source,
    TEXT_PADDING,
    TEXT_PADDING,
    canvas.width - TEXT_PADDING * 2,
    TEXT_HEIGHT,
  );

  return canvas;
}

/**
 * Reads screenshots of recruitment results: the cards in a worker, and the
 * charge and mileage with the OCR engine that the PvP reports use.
 */
export class RecruitmentScanClient {
  private loading: Promise<void> | null = null;
  private worker: Worker | null = null;
  private ocr: OcrWorker | null = null;
  private jobs = new Map<number, Job>();
  private nextId = 0;
  private reading: Promise<unknown> = Promise.resolve();
  private disposed = false;

  /** `threeStarIds` are the students that a 3★ card can show. */
  constructor(private threeStarIds: ReadonlySet<string>) {}

  /** Loads the students' icons and the OCR engine once. */
  load() {
    this.loading ??= this.start().catch((error) => {
      this.loading = null;
      throw error;
    });

    return this.loading;
  }

  private async start() {
    const assetUrl = getPvpOcrAssetBaseUrl();
    const base = assetUrl.href;

    const [{ catalog, templates }, ocr] = await Promise.all([
      loadPvpIconCatalog(),
      new Promise<OcrWorker>((resolve, reject) => {
        createWorker(
          "eng",
          OEM.LSTM_ONLY,
          {
            workerPath: `${base}worker.min.js`,
            corePath: `${base}core`,
            langPath: `${base}lang`,
            cachePath: assets.version,
            workerBlobURL: assetUrl.origin !== window.location.origin,
            errorHandler: (error: unknown) => reject(new Error(String(error))),
          },
          OCR_CONFIG,
        ).then(resolve, reject);
      }),
    ]);

    if (this.disposed) {
      void ocr.terminate();
      throw canceled();
    }

    this.ocr = ocr;

    this.worker = new Worker(
      new URL("../../workers/recruitment-scan.ts", import.meta.url),
    );

    this.worker.onmessage = ({
      data,
    }: MessageEvent<RecruitmentScanResponse>) => {
      const job = this.jobs.get(data.id);
      this.jobs.delete(data.id);

      if (data.error !== undefined) {
        job?.reject(new Error(data.error));
      } else {
        job?.resolve(data.result);
      }
    };

    this.worker.onerror = (event) => {
      for (const job of this.jobs.values()) {
        job.reject(new Error(event.message || "Scan failed"));
      }

      this.jobs.clear();
    };

    this.worker.postMessage(
      {
        kind: "init",
        templates: {
          ids: catalog.students.map(({ id }) => id),
          pixels: templates,
          threeStar: catalog.students.map(({ id }) =>
            this.threeStarIds.has(id),
          ),
        },
      } satisfies RecruitmentScanRequest,
      [
        templates.buffer,
      ],
    );
  }

  /** The text of a crop and how sure the engine is of it. One read at a time. */
  private readText(image: PixelImage, digitsOnly: boolean) {
    const result = this.reading.then(async () => {
      if (!this.ocr) {
        throw canceled();
      }

      await this.ocr.setParameters({
        tessedit_pageseg_mode: PSM.SINGLE_LINE,
        tessedit_char_whitelist: digitsOnly ? "0123456789" : "",
        user_defined_dpi: "300",
      });

      const { data } = await this.ocr.recognize(drawText(image));

      return data.confidence >= MIN_CONFIDENCE ? data.text : "";
    });

    this.reading = result.catch(() => {});

    return result;
  }

  /** Null when the image doesn't show the results of a recruitment. */
  async read(file: Blob): Promise<ScreenshotReading | null> {
    await this.load();

    const scan = await new Promise<RecruitmentScreenshotScan | null>(
      (resolve, reject) => {
        if (!this.worker) {
          reject(canceled());
          return;
        }

        const id = this.nextId++;

        this.jobs.set(id, {
          resolve,
          reject,
        });

        this.worker.postMessage({
          kind: "scan",
          id,
          file,
        } satisfies RecruitmentScanRequest);
      },
    );

    if (!scan) {
      return null;
    }

    // The bubble says the charge among other words, like "40 Total!". The OCR
    // only knows English, so a number among other languages' words is read
    // on its own first
    const number = scan.chargeText ? cutNumber(scan.chargeText) : null;

    const [numberText, chargeText, mileageText] = await Promise.all([
      number ? this.readText(number, true) : "",
      scan.chargeText ? this.readText(scan.chargeText, false) : "",
      scan.mileageText ? this.readText(scan.mileageText, true) : "",
    ]);

    const range = scan.chargeRange;

    // Whether the bar is filled about as far as a charge fills it
    const fitsBar = (charge: number) => {
      if (!range) {
        return true;
      }

      const tolerance = Math.max(
        CHARGE_TOLERANCE,
        range[1] * CHARGE_TOLERANCE_SHARE,
      );

      return charge >= range[0] - tolerance && charge <= range[1] + tolerance;
    };

    const read = [
      numberText,
      chargeText,
    ]
      .map((text) => Number.parseInt(text.match(/\d+/)?.[0] ?? "", 10))
      .find(
        (charge) =>
          Number.isInteger(charge) && charge <= HARD_PITY && fitsBar(charge),
      );

    // A pick-up empties the charge, so one lower than the recruitment's
    // students says which of them was the pick-up. This finds a pick-up student
    // recruited before, whose card can show 50 Eligma like any 3★ student's
    const cards = [
      ...scan.cards,
    ];
    const emptiedAt = read === undefined ? -1 : cards.length - 1 - read;
    const emptying = cards[emptiedAt];

    if (emptying?.stars === 3 && !emptying.pickup) {
      cards[emptiedAt] = {
        ...emptying,
        pickup: true,
        studentId: emptying.studentId ?? scan.bannerStudentId,
      };
    }

    // After a pick-up, the charge is the students recruited after it
    const lastPickup = cards.findLastIndex(({ pickup }) => pickup);
    const counted = lastPickup < 0 ? null : cards.length - 1 - lastPickup;

    const exact = counted !== null && fitsBar(counted) ? counted : read;
    const estimate = range ? Math.round((range[0] + range[1]) / 2) : null;

    const mileage = Number.parseInt(mileageText.replace(/\s/g, ""), 10);

    return {
      cards,
      kind: scan.kind,
      mileage: Number.isInteger(mileage) ? mileage : null,
      charge: exact ?? counted ?? estimate,
      chargeApproximate:
        exact === undefined && counted === null && estimate !== null,
      bannerStudentId: scan.bannerStudentId,
      chargeRegion: scan.chargeRegion,
      mileageRegion: scan.mileageRegion,
    };
  }

  dispose() {
    this.disposed = true;
    this.worker?.terminate();
    this.worker = null;
    void this.ocr?.terminate();
    this.ocr = null;

    for (const job of this.jobs.values()) {
      job.reject(canceled());
    }

    this.jobs.clear();
  }
}
