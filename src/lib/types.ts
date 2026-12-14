import type { LayoutStudent } from "@/lib/data/layout-students";

export const STAR_LEVELS = [
  1,
  2,
  3,
  4,
  5,
] as const;

export const UE_LEVELS = [
  1,
  2,
  3,
  4,
] as const;

export const GAME_SERVERS = [
  "JP",
  "KR",
  "TW",
  "NA",
  "Asia",
  "EU",
  "CN",
] as const;

export const RECRUITMENT_GAME_SERVERS = [
  "JP",
  "KR",
  "TW",
  "NA",
  "Asia",
  "EU",
] as const;

export const PVP_SEASONS = [
  1,
  2,
  3,
  4,
  5,
  6,
  7,
  8,
  9,
  10,
  11,
  12,
] as const;

export const LATEST_PVP_SEASON: PVPSeasonNumber = 12;

export const BORROW_SLOT_GAMEMODES = [
  "raid",
  "jfd",
  "conquest",
  "tower",
] as const;

export const PVP_COUNTER_RANGES = [
  350,
  450,
  550,
  650,
  750,
  850,
] as const;

export const GAME_SERVER_NAMES: Record<GameServer, string> = {
  JP: "Japan",
  KR: "Korea",
  TW: "Taiwan, Hong Kong, Macao",
  NA: "North America",
  Asia: "Asia",
  EU: "Global (EU)",
  CN: "China",
};

export const LATEST_PVP_SEASON_BY_SERVER: Record<GameServer, PVPSeasonNumber> =
  {
    JP: 12,
    KR: 11,
    TW: 11,
    NA: 11,
    Asia: 11,
    EU: 11,
    CN: 11,
  };

export const BORROW_SLOT_GAMEMODE_NAMES: Record<BorrowSlotGameMode, string> = {
  raid: "Total Assault, Grand Assault, Allied Operation",
  jfd: "Joint Firing Drill",
  conquest: "Conquest",
  tower: "Final Restriction Release",
};

export const BORROW_SLOT_GAMEMODE_SHORT_NAMES: Record<
  BorrowSlotGameMode,
  string
> = {
  raid: "Total & Grand Assault, Allied Ops.",
  jfd: "Joint Firing Drill",
  conquest: "Conquest",
  tower: "Final Restriction Release",
};

export type PVPSeasonNumber = (typeof PVP_SEASONS)[number];

export type StarLevel = (typeof STAR_LEVELS)[number];
export type UELevel = (typeof UE_LEVELS)[number];

export type GameServer = (typeof GAME_SERVERS)[number];
export type RecruitmentGameServer = (typeof RECRUITMENT_GAME_SERVERS)[number];

export type BorrowSlotGameMode = (typeof BORROW_SLOT_GAMEMODES)[number];

export type PVPMatchType = "attack" | "defense";
export type PVPFormationPresetType = PVPMatchType | "both";

export type PVPCounterRange = (typeof PVP_COUNTER_RANGES)[number];

export type PVPCounterDefenseSlot =
  | {
      studentId?: string;
      range?: number;
      tank?: boolean;
    }
  | {
      range: PVPCounterRange;
    }
  | {
      tank: true;
    }
  | {
      any: true;
    };

export type Student = LayoutStudent;

export function getPvpSeasonsForServer(server: GameServer) {
  const latest = LATEST_PVP_SEASON_BY_SERVER[server];

  return PVP_SEASONS.filter((season) => season <= latest);
}

export function isPvpSeasonAvailable(server: GameServer, season: number) {
  return season <= LATEST_PVP_SEASON_BY_SERVER[server];
}
