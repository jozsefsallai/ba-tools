// Resolved by the esbuild plugin in trigger.config.ts to the private submodule, or to a stub.
declare module "mx-data-sync:entry" {
  export const listNewStudents:
    | import("@/lib/game-data/contract").DataSyncModule["listNewStudents"]
    | undefined;

  export const listStudents:
    | import("@/lib/game-data/contract").DataSyncModule["listStudents"]
    | undefined;

  export const listGifts:
    | import("@/lib/game-data/contract").DataSyncModule["listGifts"]
    | undefined;

  export const listFavorItems:
    | import("@/lib/game-data/contract").DataSyncModule["listFavorItems"]
    | undefined;

  export const extractImageAssets:
    | import("@/lib/game-data/contract").DataSyncModule["extractImageAssets"]
    | undefined;

  export const checkImageAssets:
    | import("@/lib/game-data/contract").DataSyncModule["checkImageAssets"]
    | undefined;

  export const checkAudioAssets:
    | import("@/lib/game-data/contract").DataSyncModule["checkAudioAssets"]
    | undefined;

  export const extractAudioAssets:
    | import("@/lib/game-data/contract").DataSyncModule["extractAudioAssets"]
    | undefined;

  export const extractBondStories:
    | import("@/lib/game-data/contract").DataSyncModule["extractBondStories"]
    | undefined;

  export const extractGameItems:
    | import("@/lib/game-data/contract").DataSyncModule["extractGameItems"]
    | undefined;

  export const listFurniture:
    | import("@/lib/game-data/contract").DataSyncModule["listFurniture"]
    | undefined;

  export const listCafe:
    | import("@/lib/game-data/contract").DataSyncModule["listCafe"]
    | undefined;

  export const extractCafe:
    | import("@/lib/game-data/contract").DataSyncModule["extractCafe"]
    | undefined;

  export const listStudentModels:
    | import("@/lib/game-data/contract").DataSyncModule["listStudentModels"]
    | undefined;

  export const extractStudentModels:
    | import("@/lib/game-data/contract").DataSyncModule["extractStudentModels"]
    | undefined;

  export const extractEngrave:
    | import("@/lib/game-data/contract").DataSyncModule["extractEngrave"]
    | undefined;

  export const extractMissions:
    | import("@/lib/game-data/contract").DataSyncModule["extractMissions"]
    | undefined;

  export const extractStories:
    | import("@/lib/game-data/contract").DataSyncModule["extractStories"]
    | undefined;

  export const extractStudentSkills:
    | import("@/lib/game-data/contract").DataSyncModule["extractStudentSkills"]
    | undefined;

  export const extractUpcomingContent:
    | import("@/lib/game-data/contract").DataSyncModule["extractUpcomingContent"]
    | undefined;

  export const getJpMaintenance:
    | import("@/lib/game-data/contract").DataSyncModule["getJpMaintenance"]
    | undefined;
}
