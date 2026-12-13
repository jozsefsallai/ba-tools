import type { MissionObjectType } from "@/lib/game-data/contract";

/** Tiles echelons can be deployed on; `FixedStartNN` counts too. */
export function isStartObject(type: MissionObjectType) {
  return type === "Start" || type.startsWith("FixedStart");
}

/** The Pyroxene box on Hard missions. */
export function isBoxObject(type: MissionObjectType) {
  return type === "Parcel" || type === "ParcelOneTimePerAccount";
}
