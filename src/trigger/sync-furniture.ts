import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { logger, type Task, task } from "@trigger.dev/sdk";
import type { ListFurnitureResult } from "../lib/game-data/contract";
import {
  type SaveFurnitureResult,
  saveFurniture,
} from "../lib/game-data/furniture.server";
import { loadMxDataSync } from "./lib/mx-data-sync";
import { retryOnLargerMachine } from "./lib/retry";
import { type SyncFurniturePayload, syncFurniturePayload } from "./schemas";

export type SyncFurnitureResult = {
  gameVersion: ListFurnitureResult["gameVersion"];
  dryRun: boolean;
  extracted: number;
  saved: SaveFurnitureResult | null;
};

export const syncFurnitureTask: Task<
  "sync-furniture",
  SyncFurniturePayload,
  SyncFurnitureResult
> = task({
  id: "sync-furniture",
  retry: retryOnLargerMachine("small-2x"),
  run: async (payload: SyncFurniturePayload) => {
    const { sqlcipherKey, globalSqlcipherKey, dryRun } =
      syncFurniturePayload.parse(payload);

    const { listFurniture } = await loadMxDataSync();

    const workDir = await mkdtemp(join(tmpdir(), "mx-data-sync-"));

    const result = await listFurniture({
      sqlcipherKey,
      globalSqlcipherKey,
      cacheDir: join(workDir, "cache"),
      logger,
    });

    return {
      gameVersion: result.gameVersion,
      dryRun,
      extracted: result.furniture.length,
      saved: dryRun ? null : await saveFurniture(result.furniture),
    };
  },
});
