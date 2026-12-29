import { AbortTaskRunError } from "@trigger.dev/sdk";
import type { DataSyncModule } from "../../lib/game-data/contract";

// Loads the mx-data-sync module, ending the run with an error when it isn't
// bundled.
export async function loadMxDataSync(): Promise<DataSyncModule> {
  const {
    listNewStudents,
    listStudents,
    listGifts,
    listFavorItems,
    extractImageAssets,
    checkImageAssets,
    checkAudioAssets,
    extractAudioAssets,
    extractStudentSkills,
    extractBondStories,
    extractEngrave,
    extractStories,
    extractUpcomingContent,
    extractMissions,
    extractGameItems,
    listFurniture,
    listCafe,
    extractCafe,
    listStudentModels,
    extractStudentModels,
    getJpMaintenance,
  } = await import("mx-data-sync:entry");

  if (
    !listNewStudents ||
    !listStudents ||
    !listGifts ||
    !listFavorItems ||
    !extractImageAssets ||
    !checkImageAssets ||
    !checkAudioAssets ||
    !extractAudioAssets ||
    !extractStudentSkills ||
    !extractBondStories ||
    !extractEngrave ||
    !extractStories ||
    !extractUpcomingContent ||
    !extractMissions ||
    !extractGameItems ||
    !listFurniture ||
    !listCafe ||
    !extractCafe ||
    !listStudentModels ||
    !extractStudentModels ||
    !getJpMaintenance
  ) {
    throw new AbortTaskRunError(
      "mx-data-sync is not bundled with this deployment (private submodule missing).",
    );
  }

  return {
    listNewStudents,
    listStudents,
    listGifts,
    listFavorItems,
    extractImageAssets,
    checkImageAssets,
    checkAudioAssets,
    extractAudioAssets,
    extractStudentSkills,
    extractBondStories,
    extractEngrave,
    extractStories,
    extractUpcomingContent,
    extractMissions,
    extractGameItems,
    listFurniture,
    listCafe,
    extractCafe,
    listStudentModels,
    extractStudentModels,
    getJpMaintenance,
  };
}
