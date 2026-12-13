import { createWorker, type Worker as OcrWorker, OEM, PSM } from "tesseract.js";
import {
  getPvpEnemyNameStatus,
  getPvpLevelEnd,
  PVP_OCR_CONFIDENCE_THRESHOLD,
  type PvpExtractedUnit,
  type PvpExtractionResult,
  type PvpOcrField,
  type PvpOcrMode,
  type PvpOcrProgress,
  type PvpOcrReading,
  type PvpPixelImage,
  type PvpStudentField,
  type PvpStudentIdentity,
  parsePvpDamage,
} from "@/lib/pvp";
import { recognizePvpAnonymousOpponent } from "@/lib/pvp/anonymous-icon";
import { drawPvpCrop, drawPvpPixels } from "@/lib/pvp/canvas";
import { PvpIconMatcher } from "@/lib/pvp/icon-matcher";
import { getPvpOcrAssetBaseUrl } from "@/lib/pvp/ocr-asset-url";
import assets from "@/lib/pvp/ocr-assets.json";
import { type PvpPreparedReport, preprocessPvpText } from "@/lib/pvp/ocr-image";
import { recognizeRemoteOpponentName } from "@/lib/pvp/opponent-name-client";
import type { PVPScreenshotROIs } from "@/lib/pvp/screenshot-types";
import { loadPvpStatusTemplates } from "@/lib/pvp/status-templates";
import type {
  PvpPrepareRequest,
  PvpWorkerResponse,
} from "@/lib/pvp/worker-types";

const OCR_LANGUAGE = "eng";

const TESSERACT_CONFIG = {
  load_system_dawg: "0",
  load_freq_dawg: "0",
  load_number_dawg: "0",
  load_punc_dawg: "0",
  load_bigram_dawg: "0",
  load_unambig_dawg: "0",
};

// White border around each crop handed to Tesseract
const OCR_CROP_PADDING = 12;

// Preprocessing tried in order until a reading is certain (for text, not
// before the second attempt)
const TEXT_ATTEMPTS: OcrAttempt[] = [
  {
    threshold: false,
    scale: 3,
  },
  {
    threshold: false,
    scale: 4,
  },
  {
    threshold: true,
    scale: 3,
  },
];

const DIGIT_ATTEMPTS: OcrAttempt[] = [
  {
    threshold: false,
    scale: 3,
  },
  {
    threshold: true,
    scale: 3,
  },
];

type OcrAttempt = {
  threshold: boolean;
  scale: number;
  pageSegMode?: PSM;
};

type PvpOcrExtractOptions = {
  signal: AbortSignal;
  onProgress?: (progress: PvpOcrProgress) => void;
  students?: readonly PvpStudentIdentity[];
  recognizeOpponentName?: boolean;
};

function aborted() {
  return new DOMException("Screenshot import canceled", "AbortError");
}

function withAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) {
    return Promise.reject(aborted());
  }

  return new Promise((resolve, reject) => {
    function cancel() {
      reject(aborted());
    }

    signal.addEventListener("abort", cancel, {
      once: true,
    });

    promise
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", cancel));
  });
}

async function prepare(
  rois: PVPScreenshotROIs,
  signal: AbortSignal,
): Promise<PvpPreparedReport> {
  const templates = await withAbort(loadPvpStatusTemplates(), signal);

  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL("../../workers/pvp-ocr-image.ts", import.meta.url),
    );

    function finish() {
      signal.removeEventListener("abort", cancel);
      worker.terminate();
    }

    function cancel() {
      finish();
      reject(aborted());
    }

    worker.onmessage = (
      event: MessageEvent<PvpWorkerResponse<PvpPreparedReport>>,
    ) => {
      finish();

      if (event.data.result) {
        resolve(event.data.result);
      } else {
        reject(new Error(event.data.error ?? "Unable to segment screenshot"));
      }
    };

    worker.onerror = (event) => {
      finish();
      reject(new Error(event.message));
    };

    signal.addEventListener("abort", cancel, {
      once: true,
    });

    if (signal.aborted) {
      cancel();
      return;
    }

    // Templates are cached for later imports, so only the ROIs are transferred
    worker.postMessage(
      {
        rois,
        templates,
      } satisfies PvpPrepareRequest,
      Object.values(rois).map((pixels) => pixels.buffer as ArrayBuffer),
    );
  });
}

function ocrAttempts(crop: PvpPixelImage, mode: PvpOcrMode): OcrAttempt[] {
  if (mode === "text") {
    return [
      ...TEXT_ATTEMPTS,
    ];
  }

  const attempts = [
    ...DIGIT_ATTEMPTS,
  ];

  if (crop.width < crop.height * 1.5) {
    // Tesseract can discard an isolated zero as a non-text blob even in
    // SINGLE_CHAR mode. RAW_LINE bypasses those segmentation heuristics.
    for (const pageSegMode of [
      PSM.SINGLE_CHAR,
      PSM.RAW_LINE,
    ]) {
      for (const threshold of [
        false,
        true,
      ]) {
        attempts.push({
          threshold,
          scale: 4,
          pageSegMode,
        });
      }
    }
  }

  return attempts;
}

// A parsed reading beats an unparsed one; otherwise the more confident wins
function isBetterField<T>(field: PvpOcrField<T>, best: PvpOcrField<T> | null) {
  if (!best) {
    return true;
  }

  if (field.value != null && best.value == null) {
    return true;
  }

  return (
    (field.value != null) === (best.value != null) &&
    field.confidence > best.confidence
  );
}

async function recognizeField<T>(
  worker: OcrWorker,
  crop: PvpPixelImage | null,
  mode: PvpOcrMode,
  parse: (text: string) => T | null,
  signal: AbortSignal,
): Promise<PvpOcrField<T>> {
  if (!crop) {
    return {
      value: null,
      rawText: "",
      confidence: 0,
      uncertain: true,
      crop: null,
    };
  }

  await withAbort(
    worker.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_LINE,
      tessedit_char_whitelist: mode === "digits" ? "0123456789" : "",
      tessedit_char_blacklist: "",
      preserve_interword_spaces: "1",
      user_defined_dpi: "300",
    }),
    signal,
  );

  let best: PvpOcrField<T> | null = null;

  const readings: PvpOcrReading[] = [];

  for (const [attempt, { threshold, scale, pageSegMode }] of ocrAttempts(
    crop,
    mode,
  ).entries()) {
    if (pageSegMode) {
      await withAbort(
        worker.setParameters({
          tessedit_pageseg_mode: pageSegMode,
        }),
        signal,
      );
    }

    const canvas = document.createElement("canvas");

    drawPvpCrop(
      canvas,
      preprocessPvpText(crop, mode, threshold),
      scale,
      OCR_CROP_PADDING,
    );

    const { data } = await withAbort(worker.recognize(canvas), signal);

    const value = parse(data.text);

    readings.push({
      rawText: data.text.trim(),
      confidence: data.confidence,
      language: OCR_LANGUAGE,
      preprocessing: `${threshold ? "threshold" : "grayscale"} ${scale}x`,
    });

    const field = {
      value,
      rawText: data.text.trim(),
      confidence: data.confidence,
      uncertain:
        value == null || data.confidence < PVP_OCR_CONFIDENCE_THRESHOLD,
      crop,
    };

    if (isBetterField(field, best)) {
      best = field;
    }

    if (
      best?.value != null &&
      !best.uncertain &&
      (mode !== "text" || attempt >= 1)
    ) {
      break;
    }
  }

  return {
    ...best,
    alternatives: mode === "text" ? readings : undefined,
  } as PvpOcrField<T>;
}

// Where the "Lv. 12" label ends in the name crop, so the name lookup can leave
// it out
async function readOpponentLevelEnd(
  worker: OcrWorker,
  image: PvpPixelImage,
  signal: AbortSignal,
) {
  await withAbort(
    worker.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_LINE,
      tessedit_char_whitelist: "",
      tessedit_char_blacklist: "",
    }),
    signal,
  );

  const canvas = document.createElement("canvas");

  drawPvpPixels(canvas, image);

  const { data } = await withAbort(
    worker.recognize(
      canvas,
      {},
      {
        blocks: true,
      },
    ),
    signal,
  );

  return getPvpLevelEnd(
    data.blocks?.[0]?.paragraphs?.[0]?.lines?.[0]?.words ?? [],
  );
}

export class PvpOcrClient {
  private worker: OcrWorker | null = null;
  private icons = new PvpIconMatcher();
  private loading: Promise<OcrWorker> | null = null;
  private generation = 0;
  private busy = false;
  private listener?: (progress: PvpOcrProgress) => void;

  async warmup(onProgress?: (progress: PvpOcrProgress) => void) {
    this.listener = onProgress;
    this.loading ??= this.load();

    await Promise.all([
      this.loading,
      this.icons.warmup(onProgress),
    ]);

    onProgress?.({
      stage: "ready",
      progress: 1,
    });
  }

  private load() {
    const generation = this.generation;
    const assetUrl = getPvpOcrAssetBaseUrl();
    const base = assetUrl.href;

    let rejectLoad: (error: Error) => void = () => {};

    const failure = new Promise<never>((_, reject) => {
      rejectLoad = reject;
    });

    const initialization = createWorker(
      OCR_LANGUAGE,
      OEM.LSTM_ONLY,
      {
        workerPath: `${base}worker.min.js`,
        corePath: `${base}core`,
        langPath: `${base}lang`,
        cachePath: assets.version,
        workerBlobURL: assetUrl.origin !== window.location.origin,
        logger: (message) => {
          if (/loading/.test(message.status)) {
            this.listener?.({
              stage: "loading",
              progress: message.progress,
            });
          }
        },
        errorHandler: (error: unknown) => rejectLoad(new Error(String(error))),
      },
      TESSERACT_CONFIG,
    );

    return Promise.race([
      initialization,
      failure,
    ])
      .then(async (worker) => {
        if (generation !== this.generation) {
          await worker.terminate();
          throw aborted();
        }

        this.worker = worker;

        return worker;
      })
      .catch((error) => {
        if (generation === this.generation) {
          this.loading = null;
        }

        throw error;
      });
  }

  dispose() {
    this.generation++;
    this.listener = undefined;
    this.icons.dispose();
    void this.worker?.terminate();
    this.worker = null;
    this.loading = null;
    this.busy = false;
  }

  async extract(
    rois: PVPScreenshotROIs,
    options: PvpOcrExtractOptions,
  ): Promise<PvpExtractionResult> {
    if (this.busy) {
      throw new Error("Screenshot extraction is already running");
    }

    const { signal, onProgress } = options;
    const started = performance.now();
    const generation = this.generation;

    this.busy = true;

    const cancel = () => this.dispose();

    signal.addEventListener("abort", cancel, {
      once: true,
    });

    try {
      const prepared = await prepare(rois, signal);

      if (!prepared.valid) {
        return {
          valid: false,
          battle: null,
          elapsedMs: performance.now() - started,
        };
      }

      const unitCrops = [
        ...prepared.myUnits,
        ...prepared.enemyUnits,
      ];

      const anonymousRep = recognizePvpAnonymousOpponent(
        prepared.enemyStudentRep,
      );

      const iconCrops = [
        ...unitCrops.map((unit) => unit.icon),
        ...(anonymousRep
          ? []
          : [
              prepared.enemyStudentRep,
            ]),
      ];

      await withAbort(this.warmup(onProgress), signal);

      // Icons are matched in their own worker while Tesseract reads the name
      // and damage below
      const iconMatching = withAbort(
        this.icons.match(
          iconCrops,
          options.students?.map((student) => student.id),
        ),
        signal,
      );

      void iconMatching.catch(() => {});

      if (!this.worker) {
        throw aborted();
      }

      const worker = this.worker;

      this.listener = onProgress;

      await withAbort(
        worker.reinitialize(OCR_LANGUAGE, OEM.LSTM_ONLY, TESSERACT_CONFIG),
        signal,
      );

      let completed = 0;

      const total =
        2 + (prepared.myUnits.length + prepared.enemyUnits.length) * 2;

      function progress() {
        onProgress?.({
          stage: "recognizing",
          progress: ++completed / total,
        });
      }

      const readName = !anonymousRep && options.recognizeOpponentName !== false;

      const levelEnd = readName
        ? await readOpponentLevelEnd(worker, prepared.enemyName, signal)
        : undefined;

      const nameRecognition = readName
        ? recognizeRemoteOpponentName(prepared.enemyName, signal, levelEnd)
        : undefined;

      void nameRecognition?.catch(() => {});

      const damages: PvpOcrField<number>[] = [];

      for (const unit of unitCrops) {
        damages.push(
          await recognizeField(
            worker,
            unit.damage,
            "digits",
            parsePvpDamage,
            signal,
          ),
        );

        progress();
      }

      const matches = await iconMatching;

      const catalog = new Map(
        options.students?.map((student) => [
          student.id,
          student.name,
        ]),
      );

      const studentField = (index: number): PvpStudentField => {
        const match = matches[index];

        if (!match) {
          throw new Error("Incomplete student icon matches");
        }

        const name =
          match.studentId &&
          (catalog.get(match.studentId) ??
            this.icons.studentName(match.studentId));

        progress();

        return {
          value: name || null,
          rawText: "",
          confidence: match.confidence,
          uncertain: match.uncertain,
          crop: iconCrops[index],
          iconMatch: match,
        };
      };

      const units: PvpExtractedUnit[] = [];

      for (const [index, unit] of unitCrops.entries()) {
        units.push({
          sourceIndex: unit.sourceIndex,
          combatClass: unit.combatClass,
          student: studentField(index),
          damage: damages[index],
        });
      }

      const myUnits = units.slice(0, prepared.myUnits.length);
      const enemyUnits = units.slice(prepared.myUnits.length);
      const enemyStudentRep = anonymousRep ?? studentField(unitCrops.length);

      if (anonymousRep) {
        progress();
      }

      const enemyNameRecognition = await nameRecognition;

      const enemyName: PvpOcrField<string> = {
        value: enemyNameRecognition?.name ?? null,
        rawText:
          enemyNameRecognition?.rawText ?? enemyNameRecognition?.name ?? "",
        confidence:
          anonymousRep?.confidence ??
          (enemyNameRecognition?.source === "cache" ? 100 : 0),
        uncertain: enemyNameRecognition?.uncertain ?? false,
        crop: prepared.enemyName,
      };

      progress();

      const enemyNameStatus = getPvpEnemyNameStatus(
        enemyName,
        anonymousRep != null,
      );

      signal.throwIfAborted();

      return {
        valid: true,
        battle: {
          battleType: prepared.battleType,
          result: prepared.result,
          enemyName,
          enemyNameRecognition,
          enemyNameStatus,
          enemyStudentRep,
          myUnits,
          enemyUnits,
        },
        elapsedMs: performance.now() - started,
      };
    } catch (error) {
      if (generation === this.generation) {
        this.dispose();
      }

      throw error;
    } finally {
      signal.removeEventListener("abort", cancel);

      if (generation === this.generation) {
        this.busy = false;
        this.listener = undefined;
      }
    }
  }
}
