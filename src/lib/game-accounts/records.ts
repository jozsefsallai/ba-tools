import {
  type GameServer,
  RECRUITMENT_GAME_SERVERS,
  type RecruitmentGameServer,
} from "@/lib/types";

export const RECORD_TABLES = [
  "roster",
  "recruitmentAccount",
  "cafeAccount",
  "pvpSeason",
  "giftInventory",
] as const;

export type RecordTable = (typeof RECORD_TABLES)[number];

/** A PVP log covers one season, so an account has many. It has one of the rest. */
export function isSingleRecord(table: RecordTable) {
  return table !== "pvpSeason";
}

export function isServerSupported(table: RecordTable, gameServer: GameServer) {
  if (table !== "recruitmentAccount" && table !== "cafeAccount") {
    return true;
  }

  return RECRUITMENT_GAME_SERVERS.includes(gameServer as RecruitmentGameServer);
}
