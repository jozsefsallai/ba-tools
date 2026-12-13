import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { logger, type Task, task } from "@trigger.dev/sdk";
import type { ExtractStoriesResult } from "../lib/game-data/contract";
import { buildStoryRecords } from "../lib/game-data/story-chunks";
import {
  type SyncStoryIndexResult,
  syncStoryIndex,
} from "../lib/game-data/story-index.server";
import { loadMxDataSync } from "./lib/mx-data-sync";
import { retryOnLargerMachine } from "./lib/retry";
import { type SyncStoriesPayload, syncStoriesPayload } from "./schemas";

export type SyncStoriesResult = {
  gameVersion: ExtractStoriesResult["gameVersion"];
  dryRun: boolean;
  extracted: {
    episodes: number;
    records: number;
  };
  synced: SyncStoryIndexResult;
  unmapped: ExtractStoriesResult["unmapped"];
  warnings: string[];
};

export const syncStoriesTask: Task<
  "sync-stories",
  SyncStoriesPayload,
  SyncStoriesResult
> = task({
  id: "sync-stories",
  // Peaks at about 500 MB: the stories and their search index records.
  machine: "small-2x",
  retry: retryOnLargerMachine("medium-1x"),
  run: async (payload: SyncStoriesPayload) => {
    const { globalSqlcipherKey, storyTypes, dryRun } =
      syncStoriesPayload.parse(payload);

    // Only the records are kept, so the episodes can be freed before syncing
    const { episodes, records, ...result } = await extractStoryRecords({
      globalSqlcipherKey,
      storyTypes,
    });

    const synced = await syncStoryIndex(records, {
      dryRun,
      storyTypes,
      onProgress: (message) => logger.info(message),
    });

    return {
      gameVersion: result.gameVersion,
      dryRun,
      extracted: {
        episodes,
        records: records.length,
      },
      synced,
      unmapped: result.unmapped,
      warnings: result.warnings,
    };
  },
});

async function extractStoryRecords(
  options: Pick<SyncStoriesPayload, "globalSqlcipherKey" | "storyTypes">,
) {
  const { extractStories } = await loadMxDataSync();

  const workDir = await mkdtemp(join(tmpdir(), "mx-data-sync-"));

  const { episodes, ...result } = await extractStories({
    ...options,
    cacheDir: join(workDir, "cache"),
    logger,
  });

  return {
    ...result,
    episodes: episodes.length,
    records: buildStoryRecords(episodes),
  };
}
