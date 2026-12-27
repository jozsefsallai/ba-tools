import { missionLabel } from "@/lib/missions/labels";
import { solveMission } from "@/lib/missions/solver";
import type { Prisma } from "~prisma";
import { db } from "../db";
import type { ExtractMissionsResult } from "./contract";
import { replaceGameItems } from "./game-items.server";
import { requireGlobal } from "./require-global";

export type SaveMissionsResult = {
  missions: number;
  items: number;
  removed: number;
  unsolved: string[];
};

function json(value: unknown) {
  return value as Prisma.InputJsonValue;
}

export async function saveMissions(
  result: ExtractMissionsResult,
  log: (message: string) => void = () => {},
): Promise<SaveMissionsResult> {
  requireGlobal(result.gameVersion.global, result.warnings);

  const unsolved: string[] = [];

  const rows = result.missions.map((mission) => {
    const started = Date.now();

    const solutions = solveMission(mission.map, {
      echelonCount: mission.echelonCount,
      sRanks: mission.starSRanks,
    });

    const label = missionLabel(mission);

    if (!solutions.fastest) {
      unsolved.push(label);
    }

    log(
      `${label}: ${solutions.fastest?.turns ?? "no"} turns (${Date.now() - started} ms)`,
    );

    return {
      ...mission,
      rewards: json(mission.rewards),
      map: json(mission.map),
      solutions: json(solutions),
      fastestTurns: solutions.fastest?.turns ?? null,
      gameVersion: result.gameVersion.jp,
    };
  });

  const ids = rows.map((r) => r.id);

  const removed = await db.$transaction(
    async (tx) => {
      const { count } = await tx.campaignMission.deleteMany({
        where: {
          id: {
            notIn: ids,
          },
        },
      });

      await tx.campaignMission.deleteMany({
        where: {
          id: {
            in: ids,
          },
        },
      });

      await tx.campaignMission.createMany({
        data: rows,
      });

      await replaceGameItems(tx, result.items);

      return count;
    },
    {
      maxWait: 10_000,
      timeout: 120_000,
    },
  );

  return {
    missions: rows.length,
    items: result.items.length,
    removed,
    unsolved,
  };
}
