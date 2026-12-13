import { startTransition } from "react";
import {
  cachePvpOpponentName,
  recognizePvpOpponentName,
} from "@/actions/pvp-opponent-name";
import type { PvpPixelImage } from "@/lib/pvp";
import { drawPvpPixels } from "@/lib/pvp/canvas";
import type { PvpOpponentNameRecognition } from "@/lib/pvp/opponent-name-types";

const RECOGNITION_TIMEOUT_MS = 25000;
const CACHE_SAVE_TIMEOUT_MS = 4000;

function runNameAction<T>(
  action: () => Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  signal.throwIfAborted();

  return new Promise<T>((resolve, reject) => {
    function cancel() {
      reject(signal.reason);
    }

    signal.addEventListener("abort", cancel, {
      once: true,
    });

    startTransition(async () => {
      try {
        signal.throwIfAborted();

        const result = await action();

        signal.throwIfAborted();
        resolve(result);
      } catch (error) {
        reject(error);
      } finally {
        signal.removeEventListener("abort", cancel);
      }
    });
  });
}

export async function recognizeRemoteOpponentName(
  crop: PvpPixelImage,
  signal: AbortSignal,
  levelEnd?: number,
): Promise<PvpOpponentNameRecognition> {
  const started = performance.now();

  try {
    const canvas = document.createElement("canvas");

    if (!drawPvpPixels(canvas, crop)) {
      throw new Error("Canvas unavailable");
    }

    const image = canvas.toDataURL("image/png").split(",")[1];

    const result = await runNameAction(
      () =>
        recognizePvpOpponentName({
          image,
          levelEnd,
        }),
      AbortSignal.any([
        signal,
        AbortSignal.timeout(RECOGNITION_TIMEOUT_MS),
      ]),
    );

    if (!result) {
      throw new Error("Name recognition unavailable");
    }

    signal.throwIfAborted();

    return result;
  } catch (error) {
    if (signal.aborted) {
      throw error;
    }

    return {
      name: null,
      source: "unresolved",
      uncertain: true,
      diagnostics: {
        error: "Name recognition unavailable",
        elapsedMs: performance.now() - started,
      },
    };
  }
}

export async function saveOpponentNameCache(
  receipt: string,
  matchId: string,
  seasonId: string,
) {
  const saved = await runNameAction(
    () =>
      cachePvpOpponentName({
        receipt,
        matchId,
        seasonId,
      }),
    AbortSignal.timeout(CACHE_SAVE_TIMEOUT_MS),
  );

  if (!saved) {
    throw new Error("Name cache update failed");
  }
}
