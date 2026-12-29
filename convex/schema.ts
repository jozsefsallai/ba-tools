import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { CAFES } from "@/lib/cafe-visits/cafes";
import {
  ALL_RAID_INFO_BOSSES,
  DEFENSE_TYPES,
  RAID_DIFFICULTIES,
  RAID_TYPES,
  TERRAINS,
} from "@/lib/raid-info";
import {
  BORROW_SLOT_GAMEMODES,
  GAME_SERVERS,
  PVP_SEASONS,
  STAR_LEVELS,
  UE_LEVELS,
} from "@/lib/types";
import { cafeMonthStats, cafeMonthTotals } from "./lib/cafeStats";

export const visibility = v.union(v.literal("private"), v.literal("public"));

export const cafeLayoutContent = {
  name: v.string(),
  visibility,
  showCreator: v.boolean(),
  room: v.object({
    floor: v.union(v.number(), v.null()),
    wallpaper: v.union(v.number(), v.null()),
    background: v.union(v.number(), v.null()),
  }),
  pieces: v.array(
    v.object({
      // `Furniture` ids of the game
      pieceId: v.number(),
      surface: v.union(
        v.literal("floor"),
        v.literal("left"),
        v.literal("right"),
      ),
      x: v.number(),
      y: v.number(),
      rotation: v.number(),
    }),
  ),
  // The game's character ids
  characterIds: v.optional(v.array(v.number())),
  // `Furniture` ids
  disabledInteractions: v.optional(v.array(v.number())),
};

export const gameServer = v.union(
  ...GAME_SERVERS.map((server) => v.literal(server)),
);

export const pvpSeasonNumber = v.union(
  ...PVP_SEASONS.map((season) => v.literal(season)),
);

export const pvpPresetMatchType = v.union(
  v.literal("attack"),
  v.literal("defense"),
  v.literal("both"),
);

export const pvpMatchType = v.union(v.literal("attack"), v.literal("defense"));

export const pvpMatchResult = v.union(v.literal("win"), v.literal("loss"));

export const cafeNumber = v.union(...CAFES.map((cafe) => v.literal(cafe)));

export const cafeInviteKind = v.union(v.literal("normal"), v.literal("bonus"));

export const formationType = v.union(
  v.literal("normal"),
  v.literal("finalRestrictionRelease"),
  v.literal("tacticalRelay"),
);

export const giftCount = v.object({
  id: v.number(),
  count: v.number(),
});

export const recruitmentPickup = v.object({
  charge: v.number(),
  studentId: v.string(),
  kind: v.optional(v.union(v.literal("permanent"), v.literal("limited"))),
});

const starLevel = v.union(...STAR_LEVELS.map((level) => v.literal(level)));

const ueLevel = v.union(...UE_LEVELS.map((level) => v.literal(level)));

export const pvpStatsTeam = v.array(
  v.object({
    studentId: v.optional(v.string()),
  }),
);

export const pvpStudentUsage = v.object({
  studentId: v.string(),
  attacks: v.number(),
  attackWins: v.number(),
  attackSlots: v.array(v.number()),
  defenses: v.number(),
  defenseWins: v.number(),
  defenseSlots: v.array(v.number()),
});

const refreshPhase = v.union(v.literal("stats"), v.literal("rankings"));

export const formationStudentItem = v.object({
  studentId: v.optional(v.string()),
  starter: v.optional(v.boolean()),
  starterOrder: v.optional(v.number()),
  starLevel: v.optional(starLevel),
  ueLevel: v.optional(ueLevel),
  borrowed: v.optional(v.boolean()),
  level: v.optional(v.number()),
});

export const formationRowLabel = v.object({
  text: v.string(),
  side: v.union(v.literal("left"), v.literal("right")),
  fontSize: v.optional(v.number()),
  color: v.optional(v.string()),
  shadowEnabled: v.optional(v.boolean()),
  shadowColor: v.optional(v.string()),
  shadowOpacity: v.optional(v.number()),
  shadowOffsetX: v.optional(v.number()),
  shadowOffsetY: v.optional(v.number()),
  shadowBlur: v.optional(v.number()),
  shadowSpread: v.optional(v.number()),
  distance: v.optional(v.number()),
});

export const formationRow = v.object({
  strikers: v.array(formationStudentItem),
  specials: v.array(formationStudentItem),
  tcs: v.optional(v.array(formationStudentItem)),
  label: v.optional(formationRowLabel),
});

export const timelineFormation = v.object({
  name: v.optional(v.string()),
  type: v.optional(formationType),
  rows: v.array(formationRow),
  rowGap: v.optional(v.number()),
  displayOverline: v.optional(v.boolean()),
  noDisplayRole: v.optional(v.boolean()),
  groupsVertical: v.optional(v.boolean()),
});

export const raidType = v.union(...RAID_TYPES.map((type) => v.literal(type)));

export const raidBoss = v.union(
  ...ALL_RAID_INFO_BOSSES.map((boss) => v.literal(boss)),
);

export const raidDefenseType = v.union(
  ...DEFENSE_TYPES.map((type) => v.literal(type)),
);

export const raidTerrain = v.union(
  ...TERRAINS.map((terrain) => v.literal(terrain)),
);

export const raidDifficulty = v.union(
  ...RAID_DIFFICULTIES.map((difficulty) => v.literal(difficulty)),
);

export const raidInfo = v.object({
  type: raidType,
  boss: v.optional(raidBoss),
  defenseTypes: v.optional(v.array(raidDefenseType)),
  terrains: v.optional(v.array(raidTerrain)),
  difficulty: v.optional(raidDifficulty),
  floor: v.optional(v.number()),
  season: v.optional(
    v.object({
      id: v.string(),
      startDate: v.string(),
      endDate: v.string(),
    }),
  ),
});

export const timelineStudentItem = v.object({
  type: v.literal("student"),
  studentId: v.string(),
  trigger: v.optional(v.string()),
  targetId: v.optional(v.string()),
  extraTargetIds: v.optional(v.array(v.string())),
  copy: v.optional(v.boolean()),
  variantId: v.optional(v.string()),
  notes: v.optional(v.string()),
  highlightColor: v.optional(v.string()),
});

export const timelineSeparatorOrientation = v.union(
  v.literal("horizontal"),
  v.literal("vertical"),
);

export const timelineSeparatorItem = v.object({
  type: v.literal("separator"),
  orientation: timelineSeparatorOrientation,
  size: v.optional(v.number()),
});

export const timelineTextItem = v.object({
  type: v.literal("text"),
  text: v.string(),
});

export const inventoryManagementItem = v.object({
  width: v.number(),
  height: v.number(),
  count: v.number(),
});

export const inventoryManagementCoords = v.object({
  x: v.number(),
  y: v.number(),
});

export const inventoryManagementBoard = v.object({
  items: v.array(inventoryManagementItem),
  emptyCells: v.array(inventoryManagementCoords),
  placedItems: v.array(
    v.object({
      item: v.union(v.literal(0), v.literal(1), v.literal(2)),
      x: v.number(),
      y: v.number(),
      width: v.number(),
      height: v.number(),
    }),
  ),
});

export const rosterItem = v.object({
  studentId: v.string(),
  starLevel,
  ueLevel: v.optional(ueLevel),
  level: v.number(),
  relationshipRank: v.number(),
  ex: v.number(),
  basic: v.number(),
  enhanced: v.number(),
  sub: v.number(),
  equipmentSlot1: v.optional(v.number()),
  equipmentSlot2: v.optional(v.number()),
  equipmentSlot3: v.optional(v.number()),
  equipmentSlot4: v.optional(v.number()),
  attackLevel: v.optional(v.number()),
  hpLevel: v.optional(v.number()),
  healLevel: v.optional(v.number()),
  featuredBorrowSlot: v.optional(
    v.union(...BORROW_SLOT_GAMEMODES.map((mode) => v.literal(mode))),
  ),
});

export const pvpFormationStudentItem = v.object({
  studentId: v.optional(v.string()),
  level: v.optional(v.number()),
  starLevel: v.optional(starLevel),
  ueLevel: v.optional(ueLevel),
  damage: v.optional(v.number()),
});

const recruitmentAggregateBucket = v.object({
  sessionCount: v.number(),
  totalPulls: v.number(),
  paidPulls: v.number(),
  totalThreeStars: v.number(),
  totalPickups: v.number(),
  rebatePulls: v.number(),
  freePulls: v.optional(v.number()),
  pyroxenesSaved: v.number(),
  softPityWins: v.number(),
  softPityLosses: v.number(),
  hardPities: v.number(),
  naturalPickups: v.number(),
  softWinPickups: v.number(),
  softLossPickups: v.number(),
  hardPityPickups: v.number(),
  pickupChargeHistogram: v.array(v.number()),
});

const recruitmentPoolStats = v.object({
  startCharge: v.number(),
  pulls: v.number(),
  endCharge: v.number(),
  pickupCount: v.number(),
  softPityWins: v.number(),
  softPityLosses: v.number(),
  hardPities: v.number(),
});

const recruitmentComputedStats = v.object({
  endCharge: v.number(),
  pickupCount: v.number(),
  softPityWins: v.number(),
  softPityLosses: v.number(),
  hardPities: v.number(),
  earnedRebateTickets: v.number(),
  rebateTicketsUsed: v.number(),
  remainingRebateTickets: v.number(),
  paidPulls: v.number(),
  freePulls: v.optional(v.number()),
  experiencedThreeStarRate: v.number(),
  experiencedPURate: v.number(),
  pullsPerPU: v.optional(v.number()),
  pullsPerThreeStar: v.optional(v.number()),
  rebatePulls: v.number(),
  pyroxenesSpent: v.number(),
  pyroxenesSaved: v.number(),
  permanentEndCharge: v.optional(v.number()),
  limitedEndCharge: v.optional(v.number()),
  pools: v.optional(
    v.object({
      permanent: recruitmentPoolStats,
      limited: recruitmentPoolStats,
    }),
  ),
  pickupClassifications: v.array(
    v.object({
      ...recruitmentPickup.fields,
      classification: v.union(
        v.literal("beforeSoftPity"),
        v.literal("softWin"),
        v.literal("afterSoftPity"),
        v.literal("hardPity"),
        // Legacy values retained for existing computed statistics.
        v.literal("natural"),
        v.literal("afterSoftLoss"),
      ),
    }),
  ),
});

export const planaMessagePart = v.object({
  type: v.literal("text"),
  text: v.string(),
});

export const planaToolPart = v.object({
  type: v.literal("tool"),
  toolName: v.string(),
  status: v.union(
    v.literal("done"),
    v.literal("error"),
    v.literal("denied"),
    v.literal("pending"),
  ),
  summary: v.optional(v.string()),
  students: v.optional(v.array(v.string())),
  link: v.optional(v.string()),
});

export const planaAssistantPart = v.union(planaMessagePart, planaToolPart);

export const planaAssistantVariant = v.object({
  clientId: v.string(),
  parts: v.array(planaAssistantPart),
  createdAt: v.number(),
});

export default defineSchema({
  users: defineTable({
    name: v.optional(v.string()),
    // The Clerk names behind `name`, minus Google's fill-ins
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    username: v.string(),
    avatar: v.optional(v.string()),
    externalId: v.string(),
    isSuperUser: v.optional(v.boolean()),
  }).index("by_externalId", [
    "externalId",
  ]),

  userPreferences: defineTable({
    userId: v.id("users"),
    timelineVisualizer: v.object({
      triggerAutoFocus: v.boolean(),
      defaultScale: v.number(),
      defaultItemSpacing: v.number(),
      defaultVerticalSeparatorSize: v.number(),
      defaultHorizontalSeparatorSize: v.number(),
      defaultWrapNotes: v.optional(v.boolean()),
      defaultExportWithTransparentBackground: v.optional(v.boolean()),
      defaultExportBackgroundColor: v.optional(v.string()),
      defaultExportBackgroundOpacity: v.optional(v.number()),
      defaultVisibility: v.optional(visibility),
      defaultShowCreator: v.optional(v.boolean()),
    }),
    formationDisplay: v.object({
      defaultScale: v.number(),
      defaultDisplayOverline: v.boolean(),
      defaultNoDisplayRole: v.boolean(),
      defaultGroupsVertical: v.boolean(),
      defaultRowGap: v.optional(v.number()),
      defaultLevelEnabled: v.optional(v.boolean()),
      defaultLevel: v.optional(v.number()),
    }),
    bond: v.optional(
      v.object({
        autoPopulateSingleTargetGifts: v.boolean(),
      }),
    ),
    pvp: v.optional(
      v.object({
        hideEmptyAgendaDays: v.boolean(),
        includeMatchesInStatisticsByDefault: v.optional(v.boolean()),
      }),
    ),
  }).index("by_userId", [
    "userId",
  ]),

  formation: defineTable({
    userId: v.id("users"),
    name: v.optional(v.string()),
    type: v.optional(formationType),
    strikers: v.array(formationStudentItem),
    specials: v.array(formationStudentItem),
    rows: v.optional(v.array(formationRow)),
    rowGap: v.optional(v.number()),
    displayOverline: v.optional(v.boolean()),
    noDisplayRole: v.optional(v.boolean()),
    groupsVertical: v.optional(v.boolean()),
  }).index("by_userId", [
    "userId",
  ]),

  timeline: defineTable({
    userId: v.id("users"),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    visibility,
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
    raid: v.optional(raidInfo),
    autoName: v.optional(v.boolean()),
  }).index("by_userId", [
    "userId",
  ]),

  // Cafe planner layouts. They're made on the device first (they work offline) and
  // sent here later, so `clientId`, not `_id`, says which layout is which.
  cafeLayout: defineTable({
    userId: v.id("users"),
    clientId: v.string(),
    ...cafeLayoutContent,
    revision: v.number(),
    updatedAt: v.number(),
  })
    .index("by_userId", [
      "userId",
    ])
    .index("by_userId_clientId", [
      "userId",
      "clientId",
    ]),

  timelineGroup: defineTable({
    userId: v.id("users"),
    name: v.string(),
    description: v.optional(v.string()),
    visibility,
    showCreator: v.optional(v.boolean()),
    timelines: v.array(v.id("timeline")),
    raid: v.optional(raidInfo),
    autoName: v.optional(v.boolean()),
  }).index("by_userId", [
    "userId",
  ]),

  // A player's account in the game. The tools' own records (`RECORD_TABLES`)
  // belong to one through `gameAccountId`, and are legacy while it's empty.
  gameAccount: defineTable({
    userId: v.id("users"),
    name: v.string(),
    gameServer,
    friendCode: v.optional(v.string()),
    studentRepId: v.optional(v.string()),
    sortOrder: v.optional(v.number()),
  })
    .index("by_userId", [
      "userId",
    ])
    .index("by_gameServer_friendCode", [
      "gameServer",
      "friendCode",
    ]),

  roster: defineTable({
    userId: v.id("users"),
    gameAccountId: v.optional(v.id("gameAccount")),
    name: v.optional(v.string()),
    introduction: v.optional(v.string()),
    accountLevel: v.number(),
    studentRepId: v.optional(v.string()),
    visibility,
    gameServer,
    friendCode: v.string(),
    students: v.array(rosterItem),
    lastUpdated: v.number(),
  })
    .index("by_userId", [
      "userId",
    ])
    .index("by_userId_gameAccountId", [
      "userId",
      "gameAccountId",
    ])
    .index("by_gameServerAndFriendCode", [
      "gameServer",
      "friendCode",
    ]),

  inventoryManagementSave: defineTable({
    userId: v.id("users"),
    name: v.string(),
    presetId: v.optional(v.string()),
    roundIndex: v.number(),
    board: inventoryManagementBoard,
    updatedAt: v.number(),
  }).index("by_userId_updatedAt", [
    "userId",
    "updatedAt",
  ]),

  giftInventory: defineTable({
    userId: v.id("users"),
    gameAccountId: v.optional(v.id("gameAccount")),
    name: v.optional(v.string()),
    gifts: v.array(giftCount),
    giftBoxes: v.optional(v.number()),
  })
    .index("by_userId", [
      "userId",
    ])
    .index("by_userId_gameAccountId", [
      "userId",
      "gameAccountId",
    ]),

  giftTarget: defineTable({
    userId: v.id("users"),
    giftInventoryId: v.id("giftInventory"),
    studentId: v.string(),
    currentExp: v.number(),
    targetExp: v.optional(v.number()),
    gifts: v.array(
      v.object({
        id: v.number(),
        enabled: v.optional(v.boolean()),
        count: v.optional(v.number()),
      }),
    ),
    useGiftBoxes: v.optional(v.boolean()),
    giftBoxCount: v.optional(v.number()),
  })
    .index("by_userId", [
      "userId",
    ])
    .index("by_giftInventory", [
      "giftInventoryId",
    ])
    .index("by_studentId", [
      "studentId",
    ]),

  pvpSeason: defineTable({
    userId: v.id("users"),
    gameAccountId: v.optional(v.id("gameAccount")),
    name: v.string(),
    gameServer,
    sortOrder: v.optional(v.number()),
    archived: v.optional(v.boolean()),
    seasonNumber: v.optional(pvpSeasonNumber),
  })
    .index("by_userId", [
      "userId",
    ])
    .index("by_userId_gameAccountId", [
      "userId",
      "gameAccountId",
    ]),

  pvpFormationPreset: defineTable({
    userId: v.id("users"),
    seasonId: v.id("pvpSeason"),
    name: v.string(),
    matchType: v.optional(pvpPresetMatchType),
    team: v.array(pvpFormationStudentItem),
    teamKey: v.optional(v.string()),
    usedByMe: v.boolean(),
  })
    .index("by_seasonId", [
      "seasonId",
    ])
    .index("by_seasonId_teamKey", [
      "seasonId",
      "teamKey",
    ])
    .index("by_userId_seasonId", [
      "userId",
      "seasonId",
    ]),

  pvpEnemyPreset: defineTable({
    userId: v.id("users"),
    seasonId: v.id("pvpSeason"),
    name: v.string(),
    opponentName: v.optional(v.string()),
    opponentStudentRepId: v.optional(v.string()),
    lastRecordedAt: v.optional(v.number()),
    latestTeam: v.optional(v.union(v.array(pvpFormationStudentItem), v.null())),
  })
    .index("by_seasonId", [
      "seasonId",
    ])
    .index("by_userId_seasonId", [
      "userId",
      "seasonId",
    ])
    .index("by_userId_seasonId_lastRecordedAt", [
      "userId",
      "seasonId",
      "lastRecordedAt",
    ])
    .index("by_userId_seasonId_opponentStudentRepId", [
      "userId",
      "seasonId",
      "opponentStudentRepId",
    ])
    .index("by_seasonId_opponentName", [
      "seasonId",
      "opponentName",
    ]),

  pvpEnemyTeam: defineTable({
    userId: v.id("users"),
    seasonId: v.id("pvpSeason"),
    enemyPresetId: v.optional(v.id("pvpEnemyPreset")),
    teamKey: v.optional(v.string()),
    team: v.array(pvpFormationStudentItem),
    matchType: pvpPresetMatchType,
    updatedAt: v.number(),
  })
    .index("by_enemyPresetId", [
      "enemyPresetId",
    ])
    .index("by_enemyPresetId_teamKey", [
      "enemyPresetId",
      "teamKey",
    ])
    .index("by_seasonId_enemyPresetId", [
      "seasonId",
      "enemyPresetId",
    ])
    .index("by_seasonId", [
      "seasonId",
    ]),

  pvpMatchRecord: defineTable({
    userId: v.id("users"),
    seasonId: v.id("pvpSeason"),
    date: v.number(),
    ownRank: v.optional(v.number()),
    opponentName: v.optional(v.string()),
    opponentStudentRepId: v.optional(v.string()),
    enemyPresetId: v.optional(v.id("pvpEnemyPreset")),
    opponentRank: v.optional(v.number()),
    matchType: pvpMatchType,
    ownTeam: v.array(pvpFormationStudentItem),
    ownTeamKey: v.optional(v.string()),
    opponentTeam: v.array(pvpFormationStudentItem),
    opponentTeamKey: v.optional(v.string()),
    result: pvpMatchResult,
    videoUrl: v.optional(v.string()),
    includeInStatistics: v.optional(v.boolean()),
  })
    .index("by_userId", [
      "userId",
    ])
    .index("by_seasonId", [
      "seasonId",
    ])
    .index("by_seasonId_date", [
      "seasonId",
      "date",
    ])
    .index("by_seasonId_ownTeamKey", [
      "seasonId",
      "ownTeamKey",
    ])
    .index("by_seasonId_opponentTeamKey", [
      "seasonId",
      "opponentTeamKey",
    ])
    .index("by_enemyPresetId_date", [
      "enemyPresetId",
      "date",
    ])
    .index("by_seasonId_enemyPresetId_date", [
      "seasonId",
      "enemyPresetId",
      "date",
    ]),

  pvpStatsPending: defineTable({
    matchId: v.id("pvpMatchRecord"),
    queuedAt: v.number(),
    remove: v.boolean(),
    seasonNumber: v.optional(pvpSeasonNumber),
    attackTeamKey: v.optional(v.string()),
    defenseTeamKey: v.optional(v.string()),
    attackTeam: v.optional(pvpStatsTeam),
    defenseTeam: v.optional(pvpStatsTeam),
    attackWon: v.optional(v.boolean()),
  })
    .index("by_matchId", [
      "matchId",
    ])
    .index("by_queuedAt", [
      "queuedAt",
    ]),

  pvpStatsContribution: defineTable({
    matchId: v.id("pvpMatchRecord"),
    seasonNumber: pvpSeasonNumber,
    attackTeamKey: v.string(),
    defenseTeamKey: v.string(),
    attackWon: v.boolean(),
    videoUrl: v.optional(v.string()),
  })
    .index("by_matchId", [
      "matchId",
    ])
    .index("by_matchup_videoUrl", [
      "seasonNumber",
      "defenseTeamKey",
      "attackTeamKey",
      "videoUrl",
    ]),

  pvpStatsAggregate: defineTable({
    seasonNumber: pvpSeasonNumber,

    // Optional compatibility fields for migration
    attackTeam: v.optional(pvpStatsTeam),
    defenseTeam: v.optional(pvpStatsTeam),

    attackTeamKey: v.string(),
    a1StudentId: v.optional(v.string()),
    a1Range: v.optional(v.number()),
    a1Tank: v.optional(v.boolean()),
    a2StudentId: v.optional(v.string()),
    a2Range: v.optional(v.number()),
    a2Tank: v.optional(v.boolean()),
    a3StudentId: v.optional(v.string()),
    a3Range: v.optional(v.number()),
    a3Tank: v.optional(v.boolean()),
    a4StudentId: v.optional(v.string()),
    a4Range: v.optional(v.number()),
    a4Tank: v.optional(v.boolean()),
    attackS1StudentId: v.optional(v.string()),
    attackS2StudentId: v.optional(v.string()),
    attackSpecialTeamKey: v.optional(v.string()),

    defenseTeamKey: v.string(),
    d1StudentId: v.optional(v.string()),
    d1Range: v.optional(v.number()),
    d1Tank: v.optional(v.boolean()),
    d2StudentId: v.optional(v.string()),
    d2Range: v.optional(v.number()),
    d2Tank: v.optional(v.boolean()),
    d3StudentId: v.optional(v.string()),
    d3Range: v.optional(v.number()),
    d3Tank: v.optional(v.boolean()),
    d4StudentId: v.optional(v.string()),
    d4Range: v.optional(v.number()),
    d4Tank: v.optional(v.boolean()),
    defenseS1StudentId: v.optional(v.string()),
    defenseS2StudentId: v.optional(v.string()),
    defenseSpecialTeamKey: v.optional(v.string()),

    wins: v.number(),
    total: v.number(),
    confidenceScore: v.number(),
  })
    .index("by_matchup", [
      "seasonNumber",
      "defenseTeamKey",
      "attackTeamKey",
    ])
    .index("by_seasonNumber", [
      "seasonNumber",
    ])
    .index("by_ranking", [
      "seasonNumber",
      "defenseTeamKey",
      "confidenceScore",
      "total",
    ])
    .index("by_similarity_ranking", [
      "seasonNumber",
      "defenseSpecialTeamKey",
      "d1Range",
      "d1Tank",
      "d2Range",
      "d2Tank",
      "d3Range",
      "d3Tank",
      "d4Range",
      "d4Tank",
      "confidenceScore",
      "total",
    ])
    .index("by_special_ranking", [
      "seasonNumber",
      "defenseSpecialTeamKey",
      "confidenceScore",
      "total",
    ])
    .index("by_d1_student_id_ranking", [
      "seasonNumber",
      "defenseSpecialTeamKey",
      "d1StudentId",
      "confidenceScore",
      "total",
    ])
    .index("by_d1_range_ranking", [
      "seasonNumber",
      "defenseSpecialTeamKey",
      "d1Range",
      "confidenceScore",
      "total",
    ])
    .index("by_d1_tank_ranking", [
      "seasonNumber",
      "defenseSpecialTeamKey",
      "d1Tank",
      "confidenceScore",
      "total",
    ])
    .index("by_d2_student_id_ranking", [
      "seasonNumber",
      "defenseSpecialTeamKey",
      "d2StudentId",
      "confidenceScore",
      "total",
    ])
    .index("by_d2_range_ranking", [
      "seasonNumber",
      "defenseSpecialTeamKey",
      "d2Range",
      "confidenceScore",
      "total",
    ])
    .index("by_d2_tank_ranking", [
      "seasonNumber",
      "defenseSpecialTeamKey",
      "d2Tank",
      "confidenceScore",
      "total",
    ])
    .index("by_d3_student_id_ranking", [
      "seasonNumber",
      "defenseSpecialTeamKey",
      "d3StudentId",
      "confidenceScore",
      "total",
    ])
    .index("by_d3_range_ranking", [
      "seasonNumber",
      "defenseSpecialTeamKey",
      "d3Range",
      "confidenceScore",
      "total",
    ])
    .index("by_d3_tank_ranking", [
      "seasonNumber",
      "defenseSpecialTeamKey",
      "d3Tank",
      "confidenceScore",
      "total",
    ])
    .index("by_d4_student_id_ranking", [
      "seasonNumber",
      "defenseSpecialTeamKey",
      "d4StudentId",
      "confidenceScore",
      "total",
    ])
    .index("by_d4_range_ranking", [
      "seasonNumber",
      "defenseSpecialTeamKey",
      "d4Range",
      "confidenceScore",
      "total",
    ])
    .index("by_d4_tank_ranking", [
      "seasonNumber",
      "defenseSpecialTeamKey",
      "d4Tank",
      "confidenceScore",
      "total",
    ])
    .index("by_season_ranking", [
      "seasonNumber",
      "confidenceScore",
      "total",
    ])
    .index("by_any_special_similarity_ranking", [
      "seasonNumber",
      "d1Range",
      "d1Tank",
      "d2Range",
      "d2Tank",
      "d3Range",
      "d3Tank",
      "d4Range",
      "d4Tank",
      "confidenceScore",
      "total",
    ])
    .index("by_any_special_d1_student_id_ranking", [
      "seasonNumber",
      "d1StudentId",
      "confidenceScore",
      "total",
    ])
    .index("by_any_special_d2_student_id_ranking", [
      "seasonNumber",
      "d2StudentId",
      "confidenceScore",
      "total",
    ])
    .index("by_any_special_d3_student_id_ranking", [
      "seasonNumber",
      "d3StudentId",
      "confidenceScore",
      "total",
    ])
    .index("by_any_special_d4_student_id_ranking", [
      "seasonNumber",
      "d4StudentId",
      "confidenceScore",
      "total",
    ]),

  pvpStatsFormation: defineTable({
    snapshot: v.string(),
    seasonNumber: pvpSeasonNumber,
    role: pvpMatchType,
    formationKey: v.string(),
    team: pvpStatsTeam,
    s1StudentId: v.optional(v.string()),
    s2StudentId: v.optional(v.string()),
    s3StudentId: v.optional(v.string()),
    s4StudentId: v.optional(v.string()),
    s5StudentId: v.optional(v.string()),
    s6StudentId: v.optional(v.string()),
    wins: v.number(),
    total: v.number(),
    successRate: v.number(),
    confidenceScore: v.number(),
    confidenceUpper: v.number(),
  })
    .index("by_snapshot", [
      "snapshot",
    ])
    .index("by_identity", [
      "snapshot",
      "seasonNumber",
      "role",
      "formationKey",
    ])
    .index("by_confidence", [
      "snapshot",
      "seasonNumber",
      "role",
      "confidenceScore",
      "formationKey",
    ])
    .index("by_rate", [
      "snapshot",
      "seasonNumber",
      "role",
      "successRate",
      "formationKey",
    ])
    .index("by_total", [
      "snapshot",
      "seasonNumber",
      "role",
      "total",
      "formationKey",
    ]),

  pvpStatsSummary: defineTable({
    seasonNumber: pvpSeasonNumber,
    totalMatches: v.number(),
    clears: v.number(),
  }).index("by_seasonNumber", [
    "seasonNumber",
  ]),

  pvpStatsStudentUsage: defineTable({
    seasonNumber: pvpSeasonNumber,
    battles: v.number(),
    attackWins: v.number(),
    students: v.array(pvpStudentUsage),
  }).index("by_seasonNumber", [
    "seasonNumber",
  ]),

  pvpStatsStatus: defineTable({
    key: v.literal("global"),
    lastCompletedAt: v.optional(v.number()),
    nextExpectedAt: v.optional(v.number()),
    isUpdating: v.boolean(),
    traitsReady: v.optional(v.boolean()),
    traitsUpdatedAt: v.optional(v.number()),
    rankingsSnapshot: v.optional(v.string()),
    studentUsageReady: v.optional(v.boolean()),
    // Legacy: moved to `pvpStatsRefresh`
    refreshRunId: v.optional(v.string()),
    refreshHeartbeatAt: v.optional(v.number()),
    refreshPhase: v.optional(refreshPhase),
    rankingCursor: v.optional(v.string()),
  }).index("by_key", [
    "key",
  ]),

  // Internal progress of the PVP stats refresh.
  pvpStatsRefresh: defineTable({
    key: v.literal("global"),
    refreshRunId: v.optional(v.string()),
    refreshHeartbeatAt: v.optional(v.number()),
    // Set while a refresh runs
    refreshPhase: v.optional(refreshPhase),
    rankingCursor: v.optional(v.string()),
    // Whether this run changed the aggregates, so the rankings needs rebuilding
    rankingsDirty: v.optional(v.boolean()),
    studentUsageRunId: v.optional(v.string()),
    // Unset when they couldn't be read, which turns off checking against them
    studentIds: v.optional(v.array(v.string())),
    // The student metadata the traits were last computed with, sorted by id
    students: v.optional(
      v.array(
        v.object({
          studentId: v.string(),
          range: v.number(),
          isTank: v.boolean(),
        }),
      ),
    ),
    studentsUpdatedAt: v.optional(v.number()),
  }).index("by_key", [
    "key",
  ]),

  pvpStatsRebuild: defineTable({
    seasonId: v.id("pvpSeason"),
    cursor: v.optional(v.string()),
  }).index("by_seasonId", [
    "seasonId",
  ]),

  recruitmentAccount: defineTable({
    userId: v.id("users"),
    gameAccountId: v.optional(v.id("gameAccount")),
    name: v.string(),
    gameServer,
    sortOrder: v.optional(v.number()),
    archived: v.optional(v.boolean()),

    // number of permanent charge points, auto-populated from the last session
    permanentCharge: v.number(),

    // number of limited charge points, auto-populated from the last session
    limitedCharge: v.number(),
    aggregates: v.optional(
      v.object({
        permanent: recruitmentAggregateBucket,
        limited: recruitmentAggregateBucket,
        fest: recruitmentAggregateBucket,
      }),
    ),
    latestPermanentSessionId: v.optional(v.id("recruitmentSession")),
    latestLimitedSessionId: v.optional(v.id("recruitmentSession")),
  })
    .index("by_userId", [
      "userId",
    ])
    .index("by_userId_gameAccountId", [
      "userId",
      "gameAccountId",
    ]),

  recruitmentSession: defineTable({
    userId: v.id("users"),
    recruitmentAccountId: v.id("recruitmentAccount"),
    name: v.string(),
    date: v.number(),
    kind: v.union(
      v.literal("permanent"),
      v.literal("limited"),
      v.literal("mixed"),
    ),

    // whether this session took place on a fest banner with doubled 3★ rates
    isFestBanner: v.optional(v.boolean()),

    // number of rebate tickets left over from the previous pulling session
    rebateTicketsFromPreviousSession: v.number(),

    // manually adjustable number of rebate tickets used in this session
    rebateTicketsUsed: v.optional(v.number()),

    // pulls from free recruitment campaigns, counted in the pulls below. They
    // can't be rebate pulls and aren't paid for.
    freePulls: v.optional(v.number()),

    // number of charge points at the start of the session, generally auto
    // populated from the recruitment account. For mixed sessions this is the
    // permanent start charge (legacy field; prefer permanentStartCharge).
    startCharge: v.number(),

    // total number of pulls (including rebate tickets). For mixed sessions this
    // is permanentPulls + limitedPulls (legacy field).
    totalPulls: v.number(),

    permanentPulls: v.optional(v.number()),
    limitedPulls: v.optional(v.number()),
    permanentStartCharge: v.optional(v.number()),
    limitedStartCharge: v.optional(v.number()),

    // starting charges the user set by hand. A banner type without one starts
    // from the ending charge of the previous session that pulled on it.
    startChargeOverrides: v.optional(
      v.object({
        permanent: v.optional(v.number()),
        limited: v.optional(v.number()),
      }),
    ),

    // list of PUs obtained in the session, including dupes + at what charge
    // you obtained them
    pickupsObtained: v.array(recruitmentPickup),

    threeStarCount: v.number(),
    computedStats: v.optional(recruitmentComputedStats),
  })
    .index("by_userId", [
      "userId",
    ])
    .index("by_recruitmentAccountId", [
      "recruitmentAccountId",
    ])
    .index("by_recruitmentAccountId_date", [
      "recruitmentAccountId",
      "date",
    ]),

  cafeAccount: defineTable({
    userId: v.id("users"),
    gameAccountId: v.optional(v.id("gameAccount")),
    name: v.string(),
    gameServer,
    sortOrder: v.optional(v.number()),
    archived: v.optional(v.boolean()),
    pinnedStudentIds: v.optional(v.array(v.string())),
  })
    .index("by_userId", [
      "userId",
    ])
    .index("by_userId_gameAccountId", [
      "userId",
      "gameAccountId",
    ]),

  cafeVisit: defineTable({
    userId: v.id("users"),
    cafeAccountId: v.id("cafeAccount"),
    cafe: cafeNumber,
    cycleStart: v.number(),
    studentIds: v.array(v.string()),
  })
    .index("by_userId", [
      "userId",
    ])
    .index("by_cafeAccountId_cycleStart", [
      "cafeAccountId",
      "cycleStart",
    ]),

  // Each cafe takes one invite of each kind per day (two cycles).
  cafeInvite: defineTable({
    userId: v.id("users"),
    cafeAccountId: v.id("cafeAccount"),
    cafe: cafeNumber,
    kind: cafeInviteKind,
    cycleStart: v.number(),
    studentId: v.string(),
  })
    .index("by_userId", [
      "userId",
    ])
    .index("by_cafeAccountId_cycleStart", [
      "cafeAccountId",
      "cycleStart",
    ]),

  // `placedOn` and `removedOn` are cycle starts. Visitors are picked when a cycle
  // starts, so a piece counts from the cycle after `placedOn` through `removedOn`.
  cafeFurniture: defineTable({
    userId: v.id("users"),
    cafeAccountId: v.id("cafeAccount"),
    cafe: cafeNumber,
    furnitureId: v.number(),
    count: v.number(),
    placedOn: v.number(),
    removedOn: v.optional(v.number()),
    // The students the piece attracts, from the game data when it was placed,
    // so statistics can be built without it
    studentIds: v.array(v.string()),
  })
    .index("by_userId", [
      "userId",
    ])
    .index("by_cafeAccountId", [
      "cafeAccountId",
    ]),

  cafeStatsMonth: defineTable({
    userId: v.id("users"),
    cafeAccountId: v.id("cafeAccount"),
    month: v.number(),
    // Cycles with visits in any cafe
    cycles: v.number(),
    cafes: v.array(cafeMonthStats),
  }).index("by_cafeAccountId_month", [
    "cafeAccountId",
    "month",
  ]),

  // The totals of each month in `cafeStatsMonth`, kept in one small record
  // per account for the account list.
  cafeStatsSummary: defineTable({
    userId: v.id("users"),
    cafeAccountId: v.id("cafeAccount"),
    months: v.array(cafeMonthTotals),
  }).index("by_cafeAccountId", [
    "cafeAccountId",
  ]),

  donation: defineTable({
    supporterName: v.optional(v.string()),
    amount: v.number(),
    currency: v.string(),
    numberOfCoffees: v.optional(v.number()),
    supportNote: v.optional(v.string()),
    supportCreatedOn: v.number(),
    bmcSupportId: v.optional(v.string()),
    rawEvent: v.string(),
  })
    .index("by_supportCreatedOn", [
      "supportCreatedOn",
    ])
    .index("by_bmcSupportId", [
      "bmcSupportId",
    ]),

  planaChat: defineTable({
    userId: v.id("users"),
    title: v.string(),
    titleIsCustom: v.optional(v.boolean()),
    updatedAt: v.number(),
  })
    .index("by_userId_updatedAt", [
      "userId",
      "updatedAt",
    ])
    .searchIndex("search_title", {
      searchField: "title",
      filterFields: [
        "userId",
      ],
    }),

  planaTurn: defineTable({
    chatId: v.id("planaChat"),
    userId: v.id("users"),
    order: v.number(),
    userClientId: v.string(),
    userParts: v.array(planaMessagePart),
    selectedVariantIndex: v.number(),
    assistantVariants: v.array(planaAssistantVariant),
  }).index("by_chatId_order", [
    "chatId",
    "order",
  ]),
});
