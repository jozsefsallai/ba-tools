import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { logger, type Task, task } from "@trigger.dev/sdk";
import type { ExtractEngraveResult } from "../lib/game-data/contract";
import {
  type SaveEngraveResult,
  saveEngrave,
} from "../lib/game-data/engrave.server";
import { resolveSkillStudents } from "../lib/game-data/student-skills.server";
import { loadMxDataSync } from "./lib/mx-data-sync";
import { retryOnLargerMachine } from "./lib/retry";
import { type SyncEngravePayload, syncEngravePayload } from "./schemas";

export type SyncEngraveResult = {
  gameVersion: ExtractEngraveResult["gameVersion"];
  dryRun: boolean;
  extracted: {
    steps: number;
    students: number;
  };
  saved: SaveEngraveResult | null;
  missing: string[];
  warnings: string[];
};

export const syncEngraveTask: Task<
  "sync-engrave",
  SyncEngravePayload,
  SyncEngraveResult
> = task({
  id: "sync-engrave",
  retry: retryOnLargerMachine("small-2x"),
  run: async (payload: SyncEngravePayload) => {
    const { sqlcipherKey, globalSqlcipherKey, devNames, dryRun } =
      syncEngravePayload.parse(payload);

    const { extractEngrave } = await loadMxDataSync();

    const workDir = await mkdtemp(join(tmpdir(), "mx-data-sync-"));

    const result = await extractEngrave({
      sqlcipherKey,
      globalSqlcipherKey,
      students: await resolveSkillStudents(devNames),
      cacheDir: join(workDir, "cache"),
      logger,
    });

    return {
      gameVersion: result.gameVersion,
      dryRun,
      extracted: {
        steps: result.steps.length,
        students: result.students.length,
      },
      saved: dryRun ? null : await saveEngrave(result),
      missing: result.missing,
      warnings: result.warnings,
    };
  },
});
