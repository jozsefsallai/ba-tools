import { v } from "convex/values";
import type { RecordTable } from "@/lib/game-accounts/records";
import { RECRUITMENT_GAME_SERVERS } from "@/lib/types";
import {
  cafeInviteKind,
  cafeNumber,
  formationRow,
  formationStudentItem,
  formationType,
  gameServer,
  giftCount,
  inventoryManagementBoard,
  pvpFormationStudentItem,
  pvpMatchResult,
  pvpMatchType,
  pvpPresetMatchType,
  pvpSeasonNumber,
  raidBoss,
  raidDefenseType,
  raidDifficulty,
  raidInfo,
  raidTerrain,
  raidType,
  recruitmentPickup,
  rosterItem,
  timelineFormation,
  timelineSeparatorItem,
  timelineStudentItem,
  timelineTextItem,
  visibility,
} from "../schema";

export const formationArgs = {
  name: v.optional(v.string()),
  type: v.optional(formationType),
  strikers: v.array(formationStudentItem),
  specials: v.array(formationStudentItem),
  rows: v.optional(v.array(formationRow)),
  rowGap: v.optional(v.number()),
  displayOverline: v.optional(v.boolean()),
  noDisplayRole: v.optional(v.boolean()),
  groupsVertical: v.optional(v.boolean()),
};

const optionalRaid = v.optional(v.union(raidInfo, v.null()));

export const raidFilters = v.object({
  types: v.optional(v.array(raidType)),
  bosses: v.optional(v.array(raidBoss)),
  defenseTypes: v.optional(v.array(raidDefenseType)),
  terrains: v.optional(v.array(raidTerrain)),
  difficulties: v.optional(v.array(raidDifficulty)),
  floorMin: v.optional(v.number()),
  floorMax: v.optional(v.number()),
});

export const timelineArgs = {
  name: v.optional(v.string()),
  description: v.optional(v.string()),
  visibility: v.optional(visibility),
  showCreator: v.optional(v.boolean()),
  items: v.array(
    v.union(timelineStudentItem, timelineSeparatorItem, timelineTextItem),
  ),
  itemSpacing: v.optional(v.number()),
  verticalSeparatorSize: v.optional(v.number()),
  horizontalSeparatorSize: v.optional(v.number()),
  wrapNotes: v.optional(v.boolean()),
  exportWithTransparentBackground: v.optional(v.boolean()),
  exportBackgroundColor: v.optional(v.string()),
  exportBackgroundOpacity: v.optional(v.number()),
  formation: v.optional(timelineFormation),
  formationId: v.optional(v.id("formation")),
  exportIncludeFormation: v.optional(v.boolean()),
  raid: optionalRaid,
  autoName: v.optional(v.boolean()),
};

export const timelineGroupCreateArgs = {
  name: v.string(),
  description: v.optional(v.string()),
  visibility,
  showCreator: v.optional(v.boolean()),
  raid: optionalRaid,
  autoName: v.optional(v.boolean()),
};

export const timelineGroupUpdateArgs = {
  name: v.optional(v.string()),
  description: v.optional(v.string()),
  visibility: v.optional(visibility),
  showCreator: v.optional(v.boolean()),
  timelines: v.optional(v.array(v.id("timeline"))),
  raid: optionalRaid,
  autoName: v.optional(v.boolean()),
};

export const gameAccountArgs = {
  name: v.string(),
  gameServer,
  friendCode: v.optional(v.string()),
  studentRepId: v.optional(v.string()),
};

export const gameAccountUpdateArgs = {
  name: v.optional(v.string()),
  gameServer: v.optional(gameServer),
  friendCode: v.optional(v.union(v.string(), v.null())),
  studentRepId: v.optional(v.union(v.string(), v.null())),
};

const gameAccountId = v.optional(v.id("gameAccount"));

// `null` takes the record out of its game account
export const gameAccountChange = v.optional(
  v.union(v.id("gameAccount"), v.null()),
);

function recordRef<Table extends RecordTable>(table: Table) {
  return v.object({
    table: v.literal(table),
    id: v.id(table),
  });
}

export const gameAccountRecord = v.union(
  recordRef("roster"),
  recordRef("recruitmentAccount"),
  recordRef("cafeAccount"),
  recordRef("pvpSeason"),
  recordRef("giftInventory"),
);

export const rosterCreateArgs = {
  gameAccountId,
  name: v.optional(v.string()),
  introduction: v.optional(v.string()),
  accountLevel: v.number(),
  studentRepId: v.optional(v.string()),
  visibility,
  gameServer: v.optional(gameServer),
  friendCode: v.optional(v.string()),
};

export const rosterUpdateArgs = {
  name: v.optional(v.string()),
  introduction: v.optional(v.string()),
  accountLevel: v.optional(v.number()),
  studentRepId: v.optional(v.union(v.string(), v.null())),
  visibility: v.optional(visibility),
  gameServer: v.optional(gameServer),
  friendCode: v.optional(v.string()),
  students: v.optional(v.array(rosterItem)),
};

export const giftInventoryArgs = {
  name: v.optional(v.string()),
  gifts: v.optional(v.array(giftCount)),
  giftBoxes: v.optional(v.number()),
};

export const giftInventoryCreateArgs = {
  gameAccountId,
  ...giftInventoryArgs,
};

export const giftTargetCreateArgs = {
  studentId: v.string(),
  currentExp: v.optional(v.number()),
  currentRank: v.optional(v.number()),
  currentRankExp: v.optional(v.number()),
  targetExp: v.optional(v.number()),
  gifts: v.optional(v.array(giftCount)),
  giftBoxCount: v.optional(v.number()),
};

export const giftTargetUpdateArgs = {
  ...giftTargetCreateArgs,
  studentId: v.optional(v.string()),
  addExp: v.optional(v.number()),
};

export const userPreferencesArgs = {
  timelineVisualizer: v.optional(
    v.object({
      triggerAutoFocus: v.optional(v.boolean()),
      defaultScale: v.optional(v.number()),
      defaultItemSpacing: v.optional(v.number()),
      defaultVerticalSeparatorSize: v.optional(v.number()),
      defaultHorizontalSeparatorSize: v.optional(v.number()),
      defaultWrapNotes: v.optional(v.boolean()),
      defaultExportWithTransparentBackground: v.optional(v.boolean()),
      defaultExportBackgroundColor: v.optional(v.string()),
      defaultExportBackgroundOpacity: v.optional(v.number()),
      defaultVisibility: v.optional(visibility),
      defaultShowCreator: v.optional(v.boolean()),
    }),
  ),
  formationDisplay: v.optional(
    v.object({
      defaultScale: v.optional(v.number()),
      defaultDisplayOverline: v.optional(v.boolean()),
      defaultNoDisplayRole: v.optional(v.boolean()),
      defaultGroupsVertical: v.optional(v.boolean()),
      defaultRowGap: v.optional(v.number()),
      defaultLevelEnabled: v.optional(v.boolean()),
      defaultLevel: v.optional(v.number()),
    }),
  ),
  bond: v.optional(
    v.object({
      autoPopulateSingleTargetGifts: v.optional(v.boolean()),
    }),
  ),
  pvp: v.optional(
    v.object({
      hideEmptyAgendaDays: v.optional(v.boolean()),
      includeMatchesInStatisticsByDefault: v.optional(v.boolean()),
    }),
  ),
};

const recruitmentGameServer = v.union(
  ...RECRUITMENT_GAME_SERVERS.map((server) => v.literal(server)),
);

export const recruitmentAccountArgs = {
  gameAccountId,
  name: v.optional(v.string()),
  gameServer: v.optional(recruitmentGameServer),
  permanentCharge: v.number(),
  limitedCharge: v.number(),
};

export const recruitmentSessionArgs = {
  name: v.string(),
  date: v.number(),
  isFestBanner: v.boolean(),
  permanentStartCharge: v.number(),
  limitedStartCharge: v.number(),
  permanentPulls: v.number(),
  limitedPulls: v.number(),
  pickupsObtained: v.array(recruitmentPickup),
  threeStarCount: v.number(),
  rebateTicketsUsed: v.number(),
  freePulls: v.optional(v.number()),
};

export const cafeAccountArgs = {
  gameAccountId,
  name: v.optional(v.string()),
  gameServer: v.optional(recruitmentGameServer),
};

export const cafeVisitArgs = {
  cafe: cafeNumber,
  cycleStart: v.number(),
  studentIds: v.array(v.string()),
};

export const cafeInviteArgs = {
  cafe: cafeNumber,
  kind: cafeInviteKind,
  cycleStart: v.number(),
  studentId: v.string(),
};

export const cafeFurnitureArgs = {
  cafe: cafeNumber,
  furnitureId: v.number(),
  count: v.number(),
  placedOn: v.number(),
  removedOn: v.optional(v.number()),
};

export const pvpSeasonArgs = {
  gameAccountId,
  name: v.string(),
  gameServer: v.optional(gameServer),
  seasonNumber: pvpSeasonNumber,
};

export const pvpMatchCreateArgs = {
  date: v.number(),
  ownRank: v.optional(v.number()),
  opponentName: v.optional(v.string()),
  opponentStudentRepId: v.optional(v.string()),
  enemyPresetId: v.optional(v.id("pvpEnemyPreset")),
  autoCreateEnemyPreset: v.optional(v.boolean()),
  opponentRank: v.optional(v.number()),
  matchType: pvpMatchType,
  ownTeam: v.array(pvpFormationStudentItem),
  opponentTeam: v.array(pvpFormationStudentItem),
  result: pvpMatchResult,
  videoUrl: v.optional(v.string()),
  includeInStatistics: v.boolean(),
};

export const pvpMatchUpdateArgs = {
  date: v.optional(v.number()),
  ownRank: v.optional(v.number()),
  opponentName: v.optional(v.string()),
  opponentStudentRepId: v.optional(v.string()),
  enemyPresetId: v.optional(v.id("pvpEnemyPreset")),
  opponentRank: v.optional(v.number()),
  matchType: v.optional(pvpMatchType),
  ownTeam: v.optional(v.array(pvpFormationStudentItem)),
  opponentTeam: v.optional(v.array(pvpFormationStudentItem)),
  result: v.optional(pvpMatchResult),
  videoUrl: v.optional(v.string()),
  includeInStatistics: v.optional(v.boolean()),
};

export const pvpFormationPresetCreateArgs = {
  name: v.string(),
  matchType: pvpPresetMatchType,
  team: v.array(pvpFormationStudentItem),
  usedByMe: v.boolean(),
};

export const pvpFormationPresetUpdateArgs = {
  name: v.optional(v.string()),
  matchType: v.optional(pvpPresetMatchType),
  team: v.optional(v.array(pvpFormationStudentItem)),
  usedByMe: v.optional(v.boolean()),
};

export const pvpEnemyPresetCreateArgs = {
  name: v.string(),
  opponentName: v.optional(v.string()),
  opponentStudentRepId: v.optional(v.string()),
};

export const pvpEnemyPresetUpdateArgs = {
  ...pvpEnemyPresetCreateArgs,
  name: v.optional(v.string()),
};

export const pvpEnemyTeamCreateArgs = {
  enemyPresetId: v.optional(v.id("pvpEnemyPreset")),
  matchType: pvpPresetMatchType,
  team: v.array(pvpFormationStudentItem),
};

export const pvpEnemyTeamUpdateArgs = {
  matchType: v.optional(pvpPresetMatchType),
  team: v.optional(v.array(pvpFormationStudentItem)),
};

export const inventoryManagementSaveArgs = {
  name: v.string(),
  presetId: v.optional(v.string()),
  roundIndex: v.number(),
  board: inventoryManagementBoard,
};
