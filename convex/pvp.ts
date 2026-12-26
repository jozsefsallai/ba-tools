import { paginationOptsValidator } from "convex/server";
import { type Infer, v } from "convex/values";
import { stream } from "convex-helpers/server/stream";
import {
  type GameServer,
  isPvpSeasonAvailable,
  LATEST_PVP_SEASON_BY_SERVER,
  type PVPFormationPresetType,
  type PVPMatchType,
} from "@/lib/types";
import type { Doc, Id, TableNames } from "~convex/dataModel";
import type { MutationCtx, QueryCtx } from "~convex/server";
import {
  authenticatedMutation,
  authenticatedQuery,
  staffMutation,
} from "./lib/auth";
import { invalid, notFound } from "./lib/errors";
import {
  assertIdentityUnchanged,
  identityForNewRecord,
  moveToGameAccount,
} from "./lib/gameAccounts";
import { type AuthenticatedCtx, getOwnDoc } from "./lib/ownership";
import {
  latestCreationTime,
  mergeEnemyRoles,
  roleFromSet,
} from "./lib/pvpEnemies";
import { canonicalPvpTeam, getPvpTeamKey } from "./lib/teamKey";
import {
  gameAccountChange,
  pvpEnemyPresetCreateArgs,
  pvpEnemyPresetUpdateArgs,
  pvpEnemyTeamCreateArgs,
  pvpEnemyTeamUpdateArgs,
  pvpFormationPresetCreateArgs,
  pvpFormationPresetUpdateArgs,
  pvpMatchCreateArgs,
  pvpMatchUpdateArgs,
  pvpSeasonArgs,
} from "./lib/validators";
import {
  queueMatchRemoval,
  queueMatchStats,
  queueMatchStatsForSeason,
  queueSeasonRebuild,
  validatePvpTeam,
} from "./pvpStats";
import schema, {
  type pvpFormationStudentItem,
  pvpSeasonNumber,
  pvpStatsTeam,
} from "./schema";

const ENEMY_REP_SEARCH_MAX_STUDENTS = 10;
const ENEMY_REP_SEARCH_MAX_RESULTS = 30;
const MAX_PAGE_SIZE = 30;
const MAX_BULK_IMPORT_MATCHES = 100;

// About 2 MB. Loading a long season is slow because of the round trips.
const STATISTICS_PAGE_SIZE = 2000;

type PvpTeam = Infer<typeof pvpFormationStudentItem>[];

type EnemyTeamEntry = {
  team: ReturnType<typeof withoutDamage>;
  teamKey: string;
  roles: Set<PVPMatchType>;
  updatedAt: number;
  manualTeamId?: Id<"pvpEnemyTeam">;
  encounterCounts: Record<PVPMatchType | "total", number>;
};

type EnemyTeamSource = {
  manualTeamId?: Id<"pvpEnemyTeam">;
  countEncounter?: boolean;
};

function emptyTeam() {
  return [
    {},
    {},
    {},
    {},
    {},
    {},
  ];
}

function boundedPagination<
  Options extends {
    numItems: number;
  },
>(paginationOpts: Options) {
  return {
    ...paginationOpts,
    numItems: Math.min(Math.max(paginationOpts.numItems, 1), MAX_PAGE_SIZE),
  };
}

async function deleteDocs(
  ctx: MutationCtx,
  docs: {
    _id: Id<TableNames>;
  }[],
) {
  for (const doc of docs) {
    await ctx.db.delete(doc._id);
  }
}

async function findEnemyPresetByName(
  ctx: QueryCtx,
  seasonId: Id<"pvpSeason">,
  name: string,
  opponentStudentRepId?: string,
) {
  const presets = await ctx.db
    .query("pvpEnemyPreset")
    .withIndex("by_seasonId_opponentName", (q) =>
      q.eq("seasonId", seasonId).eq("opponentName", name.trim()),
    )
    .order("asc")
    .collect();

  return (
    presets.find(
      (preset) =>
        opponentStudentRepId === undefined ||
        preset.opponentStudentRepId === opponentStudentRepId,
    ) ?? null
  );
}

function enemyPresetMatchesName(
  preset: Pick<Doc<"pvpEnemyPreset">, "name" | "opponentName">,
  query: string,
) {
  return (
    preset.name.toLowerCase().includes(query) ||
    !!preset.opponentName?.toLowerCase().includes(query)
  );
}

async function validateEnemyPresetForMatch(
  ctx: AuthenticatedCtx,
  presetId: Id<"pvpEnemyPreset"> | undefined,
  seasonId: Id<"pvpSeason">,
) {
  if (!presetId) {
    return;
  }

  const preset = await ctx.db.get(presetId);

  if (
    !preset ||
    preset.userId !== ctx.user._id ||
    preset.seasonId !== seasonId
  ) {
    throw notFound("Opponent preset not found");
  }
}

function withoutDamage(team: PvpTeam) {
  return team.map(({ damage: _damage, ...item }) => item);
}

function enemyTeamRole(matchType: PVPMatchType): PVPMatchType {
  return matchType === "attack" ? "defense" : "attack";
}

// Two records of one team count for both roles unless they agree.
function combinedRole(
  first: PVPFormationPresetType,
  second: PVPFormationPresetType,
): PVPFormationPresetType {
  return first === second ? first : "both";
}

async function getOpponentMatches(
  ctx: QueryCtx,
  seasonId: Id<"pvpSeason">,
  presetId?: Id<"pvpEnemyPreset">,
) {
  const matches = await ctx.db
    .query("pvpMatchRecord")
    .withIndex("by_seasonId_enemyPresetId_date", (q) =>
      q.eq("seasonId", seasonId).eq("enemyPresetId", presetId),
    )
    .order("desc")
    .collect();

  return presetId
    ? matches
    : matches.filter((match) => !match.opponentName?.trim());
}

async function getManualEnemyTeams(
  ctx: QueryCtx,
  seasonId: Id<"pvpSeason">,
  presetId?: Id<"pvpEnemyPreset">,
) {
  return await ctx.db
    .query("pvpEnemyTeam")
    .withIndex("by_seasonId_enemyPresetId", (q) =>
      q.eq("seasonId", seasonId).eq("enemyPresetId", presetId),
    )
    .collect();
}

async function findManualEnemyTeam(
  ctx: QueryCtx,
  seasonId: Id<"pvpSeason">,
  presetId: Id<"pvpEnemyPreset"> | undefined,
  teamKey: string,
) {
  const teams = await getManualEnemyTeams(ctx, seasonId, presetId);

  return teams.find((team) => getPvpTeamKey(team.team) === teamKey);
}

function addEnemyTeam(
  byKey: Map<string, EnemyTeamEntry>,
  team: PvpTeam,
  role: PVPFormationPresetType,
  updatedAt: number,
  { manualTeamId, countEncounter = false }: EnemyTeamSource = {},
) {
  if (!team.some((item) => item.studentId)) {
    return;
  }

  const normalized = withoutDamage(team);
  const key = getPvpTeamKey(normalized);
  let entry = byKey.get(key);

  if (!entry) {
    entry = {
      team: normalized,
      teamKey: key,
      roles: new Set(),
      updatedAt,
      manualTeamId,
      encounterCounts: {
        attack: 0,
        defense: 0,
        total: 0,
      },
    };

    byKey.set(key, entry);
  }

  mergeEnemyRoles(entry.roles, role);
  entry.manualTeamId = manualTeamId ?? entry.manualTeamId;

  if (countEncounter) {
    if (role === "attack") {
      entry.encounterCounts.attack += 1;
    } else if (role === "defense") {
      entry.encounterCounts.defense += 1;
    }

    entry.encounterCounts.total += 1;
  }

  if (updatedAt >= entry.updatedAt) {
    entry.team = normalized;
    entry.updatedAt = updatedAt;
  }
}

function uniqueEnemyTeams(
  matches: Doc<"pvpMatchRecord">[],
  manualTeams: Doc<"pvpEnemyTeam">[],
) {
  const byKey = new Map<string, EnemyTeamEntry>();

  for (const match of matches) {
    addEnemyTeam(
      byKey,
      match.opponentTeam,
      enemyTeamRole(match.matchType),
      match.date,
      {
        countEncounter: true,
      },
    );
  }

  for (const manual of manualTeams) {
    addEnemyTeam(byKey, manual.team, manual.matchType, manual.updatedAt, {
      manualTeamId: manual._id,
    });
  }

  return [
    ...byKey.values(),
  ]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((item) => ({
      ...item,
      roles: roleFromSet(item.roles),
    }));
}

async function getUniqueEnemyTeamsForPreset(
  ctx: QueryCtx,
  preset: {
    seasonId: Id<"pvpSeason">;
    _id?: Id<"pvpEnemyPreset">;
  },
) {
  const [matches, manualTeams] = await Promise.all([
    getOpponentMatches(ctx, preset.seasonId, preset._id),
    getManualEnemyTeams(ctx, preset.seasonId, preset._id),
  ]);

  return uniqueEnemyTeams(matches, manualTeams);
}

export async function getEnemyPresetSummary(
  ctx: QueryCtx,
  preset: Doc<"pvpEnemyPreset">,
) {
  const [matches, manualTeams] = await Promise.all([
    getOpponentMatches(ctx, preset.seasonId, preset._id),
    getManualEnemyTeams(ctx, preset.seasonId, preset._id),
  ]);

  return {
    lastRecordedAt: latestCreationTime(matches),
    latestTeam: uniqueEnemyTeams(matches, manualTeams)[0]?.team ?? null,
  };
}

async function refreshEnemyPresetSummary(
  ctx: MutationCtx,
  presetId: Id<"pvpEnemyPreset"> | undefined,
) {
  const preset = presetId ? await ctx.db.get(presetId) : null;

  if (!preset) {
    return;
  }

  const summary = await getEnemyPresetSummary(ctx, preset);

  if (
    preset.lastRecordedAt !== summary.lastRecordedAt ||
    JSON.stringify(preset.latestTeam) !== JSON.stringify(summary.latestTeam)
  ) {
    await ctx.db.patch(preset._id, summary);
  }
}

// Presets saved before latestTeam was stored work it out from their matches.
async function withLatestTeam<Preset extends Doc<"pvpEnemyPreset">>(
  ctx: QueryCtx,
  preset: Preset,
) {
  const latestTeam =
    preset.latestTeam === undefined
      ? (await getUniqueEnemyTeamsForPreset(ctx, preset))[0]?.team
      : preset.latestTeam;

  return {
    ...preset,
    latestTeam: latestTeam ?? undefined,
  };
}

function assertPvpSeasonAvailable(
  gameServer: GameServer,
  seasonNumber: number,
) {
  if (!isPvpSeasonAvailable(gameServer, seasonNumber)) {
    throw invalid(
      `Season ${seasonNumber} isn't out on this server yet; the latest is season ${LATEST_PVP_SEASON_BY_SERVER[gameServer]}.`,
    );
  }
}

async function getSeasonForUser(
  ctx: AuthenticatedCtx,
  seasonId: Id<"pvpSeason">,
) {
  return await getOwnDoc(ctx, seasonId, "PVP log not found.");
}

function getSeasonSortOrder(season: {
  _creationTime: number;
  sortOrder?: number;
}) {
  return season.sortOrder ?? -season._creationTime;
}

export const getOwnSeasons = authenticatedQuery({
  args: {},
  handler: async (ctx) => {
    const seasons = await ctx.db
      .query("pvpSeason")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .collect();

    return seasons.sort((a, b) => {
      if (Boolean(a.archived) !== Boolean(b.archived)) {
        return a.archived ? 1 : -1;
      }

      return getSeasonSortOrder(a) - getSeasonSortOrder(b);
    });
  },
});

export const getSeason = authenticatedQuery({
  args: {
    seasonId: v.id("pvpSeason"),
  },
  handler: async (ctx, { seasonId }) => {
    return await getSeasonForUser(ctx, seasonId);
  },
});

async function archiveChanges(
  ctx: AuthenticatedCtx,
  seasonId: Id<"pvpSeason">,
  archived: boolean,
): Promise<Partial<Doc<"pvpSeason">>> {
  if (archived) {
    return {
      archived,
    };
  }

  const seasons = await ctx.db
    .query("pvpSeason")
    .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
    .collect();

  const activeSeasons = seasons.filter(
    (season) => season._id !== seasonId && !season.archived,
  );

  return {
    archived,
    sortOrder: activeSeasons.length
      ? Math.min(...activeSeasons.map(getSeasonSortOrder)) - 1
      : 0,
  };
}

export const createSeason = authenticatedMutation({
  args: pvpSeasonArgs,
  handler: async (ctx, { gameAccountId, name, seasonNumber, ...args }) => {
    const account =
      gameAccountId &&
      (await identityForNewRecord(ctx, "pvpSeason", gameAccountId));

    const gameServer = account ? account.gameServer : args.gameServer;

    if (gameServer === undefined) {
      throw invalid("Send `gameAccountId` or `gameServer`.");
    }

    assertPvpSeasonAvailable(gameServer, seasonNumber);

    const seasons = await ctx.db
      .query("pvpSeason")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .collect();

    const activeSeasons = seasons.filter((season) => !season.archived);

    const sortOrder = activeSeasons.length
      ? Math.min(...activeSeasons.map(getSeasonSortOrder)) - 1
      : 0;

    return await ctx.db.insert("pvpSeason", {
      userId: ctx.user._id,
      gameAccountId,
      name: name.trim(),
      gameServer,
      seasonNumber,
      sortOrder,
    });
  },
});

export const reorderSeasons = authenticatedMutation({
  args: {
    seasonIds: v.array(v.id("pvpSeason")),
  },
  handler: async (ctx, { seasonIds }) => {
    const seasons = await ctx.db
      .query("pvpSeason")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .collect();

    const activeSeasons = seasons.filter((season) => !season.archived);
    const requestedSeasons = new Set(seasonIds);

    if (
      requestedSeasons.size !== activeSeasons.length ||
      !activeSeasons.every((season) => requestedSeasons.has(season._id))
    ) {
      throw invalid("Log order must include every active log once.");
    }

    for (const [sortOrder, seasonId] of seasonIds.entries()) {
      await ctx.db.patch(seasonId, {
        sortOrder,
      });
    }
  },
});

export const setSeasonArchived = authenticatedMutation({
  args: {
    seasonId: v.id("pvpSeason"),
    archived: v.boolean(),
  },
  handler: async (ctx, { seasonId, archived }) => {
    await getSeasonForUser(ctx, seasonId);

    await ctx.db.patch(seasonId, await archiveChanges(ctx, seasonId, archived));
  },
});

export const updateSeasonNumber = authenticatedMutation({
  args: {
    seasonId: v.id("pvpSeason"),
    seasonNumber: pvpSeasonNumber,
  },
  handler: async (ctx, { seasonId, seasonNumber }) => {
    const season = await getSeasonForUser(ctx, seasonId);

    assertPvpSeasonAvailable(season.gameServer, seasonNumber);

    await ctx.db.patch(seasonId, {
      seasonNumber,
    });

    await queueSeasonRebuild(ctx, seasonId);
  },
});

export const updateSeason = authenticatedMutation({
  args: {
    seasonId: v.id("pvpSeason"),
    gameAccountId: gameAccountChange,
    name: v.optional(pvpSeasonArgs.name),
    gameServer: pvpSeasonArgs.gameServer,
    seasonNumber: v.optional(pvpSeasonArgs.seasonNumber),
    archived: v.optional(v.boolean()),
  },
  handler: async (ctx, { seasonId, gameAccountId, archived, ...changes }) => {
    const season = await moveToGameAccount(
      ctx,
      "pvpSeason",
      await getSeasonForUser(ctx, seasonId),
      gameAccountId,
    );

    assertIdentityUnchanged(
      {
        table: "pvpSeason",
        doc: season,
      },
      changes,
    );

    const {
      name = season.name,
      gameServer = season.gameServer,
      seasonNumber = season.seasonNumber,
    } = changes;

    if (changes.name?.trim() === "") {
      throw invalid("Log name cannot be empty.");
    }

    if (seasonNumber !== undefined) {
      assertPvpSeasonAvailable(gameServer, seasonNumber);
    }

    await ctx.db.patch(seasonId, {
      name: name.trim(),
      gameServer,
      seasonNumber,
      ...(archived !== undefined &&
        (await archiveChanges(ctx, seasonId, archived))),
    });

    if (season.seasonNumber !== seasonNumber) {
      await queueSeasonRebuild(ctx, seasonId);
    }
  },
});

export const getMatchesForSeason = authenticatedQuery({
  args: {
    seasonId: v.id("pvpSeason"),
  },
  handler: async (ctx, { seasonId }) => {
    const season = await getSeasonForUser(ctx, seasonId);

    const matches = await ctx.db
      .query("pvpMatchRecord")
      .withIndex("by_seasonId", (q) => q.eq("seasonId", seasonId))
      .collect();

    return {
      season,
      matches: matches.sort((a, b) => b.date - a.date),
    };
  },
});

function statisticsTeam(team: PvpTeam) {
  return canonicalPvpTeam(team).map((item) => item.studentId ?? null);
}

export const listMatchesForStatistics = authenticatedQuery({
  args: {
    seasonId: v.id("pvpSeason"),
    cursor: v.union(v.string(), v.null()),
  },
  handler: async (ctx, { seasonId, cursor }) => {
    await getSeasonForUser(ctx, seasonId);

    const page = await ctx.db
      .query("pvpMatchRecord")
      .withIndex("by_seasonId_date", (q) => q.eq("seasonId", seasonId))
      .order("asc")
      .paginate({
        numItems: STATISTICS_PAGE_SIZE,
        cursor,
      });

    return {
      matches: page.page.map((match) => ({
        date: match.date,
        matchType: match.matchType,
        won: match.result === "win",
        ownTeam: statisticsTeam(match.ownTeam),
        opponentTeam: statisticsTeam(match.opponentTeam),
        ownRank: match.ownRank,
        opponentRank: match.opponentRank,
        opponentName: match.opponentName?.trim() || undefined,
        opponentStudentRepId: match.opponentStudentRepId,
        enemyPresetId: match.enemyPresetId,
      })),
      isDone: page.isDone,
      continueCursor: page.continueCursor,
    };
  },
});

export const getSeasonDefaults = authenticatedQuery({
  args: {
    seasonId: v.id("pvpSeason"),
  },
  handler: async (ctx, { seasonId }) => {
    await getSeasonForUser(ctx, seasonId);

    const latest = await ctx.db
      .query("pvpMatchRecord")
      .withIndex("by_seasonId_date", (q) => q.eq("seasonId", seasonId))
      .order("desc")
      .first();

    return {
      season: await ctx.db.get(seasonId),
      ownTeam: latest ? withoutDamage(latest.ownTeam) : emptyTeam(),
    };
  },
});

export const getMatchesForSeasonRange = authenticatedQuery({
  args: {
    seasonId: v.id("pvpSeason"),
    startDate: v.number(),
    endDate: v.number(),
  },
  handler: async (ctx, { seasonId, startDate, endDate }) => {
    await getSeasonForUser(ctx, seasonId);

    const matches = await ctx.db
      .query("pvpMatchRecord")
      .withIndex("by_seasonId_date", (q) =>
        q.eq("seasonId", seasonId).gte("date", startDate).lte("date", endDate),
      )
      .order("desc")
      .collect();

    return {
      season: await ctx.db.get(seasonId),
      matches,
    };
  },
});

export const getMatchesForDay = authenticatedQuery({
  args: {
    seasonId: v.id("pvpSeason"),
    dayStart: v.number(),
    dayEnd: v.number(),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { seasonId, dayStart, dayEnd, paginationOpts }) => {
    await getSeasonForUser(ctx, seasonId);

    return await ctx.db
      .query("pvpMatchRecord")
      .withIndex("by_seasonId_date", (q) =>
        q.eq("seasonId", seasonId).gte("date", dayStart).lt("date", dayEnd),
      )
      .order("desc")
      .paginate(boundedPagination(paginationOpts));
  },
});

export const getDayStats = authenticatedQuery({
  args: {
    seasonId: v.id("pvpSeason"),
    dayStart: v.number(),
    dayEnd: v.number(),
  },
  handler: async (ctx, { seasonId, dayStart, dayEnd }) => {
    await getSeasonForUser(ctx, seasonId);

    const matches = await ctx.db
      .query("pvpMatchRecord")
      .withIndex("by_seasonId_date", (q) =>
        q.eq("seasonId", seasonId).gte("date", dayStart).lt("date", dayEnd),
      )
      .collect();

    return matches.reduce(
      (stats, match) => {
        const key = match.matchType === "attack" ? "attack" : "defense";

        if (match.result === "win") {
          stats[key].wins += 1;
        } else {
          stats[key].losses += 1;
        }

        return stats;
      },
      {
        attack: {
          wins: 0,
          losses: 0,
        },
        defense: {
          wins: 0,
          losses: 0,
        },
      },
    );
  },
});

export const listFormationPresets = authenticatedQuery({
  args: {
    seasonId: v.id("pvpSeason"),
    search: v.optional(v.string()),
  },
  handler: async (ctx, { seasonId, search }) => {
    await getSeasonForUser(ctx, seasonId);

    const presets = await ctx.db
      .query("pvpFormationPreset")
      .withIndex("by_userId_seasonId", (q) =>
        q.eq("userId", ctx.user._id).eq("seasonId", seasonId),
      )
      .collect();

    const query = search?.trim().toLowerCase();

    return query
      ? presets.filter((preset) => preset.name.toLowerCase().includes(query))
      : presets;
  },
});

export const listEnemyPresets = authenticatedQuery({
  args: {
    seasonId: v.id("pvpSeason"),
    search: v.optional(v.string()),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { seasonId, search, paginationOpts }) => {
    await getSeasonForUser(ctx, seasonId);

    const query = search?.trim().toLowerCase();

    const page = await stream(ctx.db, schema)
      .query("pvpEnemyPreset")
      .withIndex("by_userId_seasonId_lastRecordedAt", (q) =>
        q.eq("userId", ctx.user._id).eq("seasonId", seasonId),
      )
      .order("desc")
      .filterWith(async (preset) =>
        query ? enemyPresetMatchesName(preset, query) : true,
      )
      .paginate(boundedPagination(paginationOpts));

    return {
      ...page,
      page: await Promise.all(
        page.page.map((preset) => withLatestTeam(ctx, preset)),
      ),
    };
  },
});

export const listEnemyPresetsByStudentRep = authenticatedQuery({
  args: {
    seasonId: v.id("pvpSeason"),
    search: v.string(),
    studentIds: v.array(v.string()),
  },
  handler: async (ctx, { seasonId, search, studentIds }) => {
    await getSeasonForUser(ctx, seasonId);

    const query = search.trim().toLowerCase();

    if (!query) {
      return [];
    }

    const presets: Doc<"pvpEnemyPreset">[] = [];

    // studentIds arrive ordered by fuzzy score, so earlier students rank first.
    for (const studentId of studentIds.slice(
      0,
      ENEMY_REP_SEARCH_MAX_STUDENTS,
    )) {
      const matches = await ctx.db
        .query("pvpEnemyPreset")
        .withIndex("by_userId_seasonId_opponentStudentRepId", (q) =>
          q
            .eq("userId", ctx.user._id)
            .eq("seasonId", seasonId)
            .eq("opponentStudentRepId", studentId),
        )
        .collect();

      presets.push(
        ...matches
          .filter((preset) => !enemyPresetMatchesName(preset, query))
          .sort((a, b) => (b.lastRecordedAt ?? 0) - (a.lastRecordedAt ?? 0)),
      );

      if (presets.length >= ENEMY_REP_SEARCH_MAX_RESULTS) {
        break;
      }
    }

    return Promise.all(
      presets
        .slice(0, ENEMY_REP_SEARCH_MAX_RESULTS)
        .map((preset) => withLatestTeam(ctx, preset)),
    );
  },
});

export const getEnemyPreset = authenticatedQuery({
  args: {
    seasonId: v.id("pvpSeason"),
    presetId: v.id("pvpEnemyPreset"),
  },
  handler: async (ctx, { seasonId, presetId }) => {
    const preset = await ctx.db.get(presetId);

    if (
      !preset ||
      preset.userId !== ctx.user._id ||
      preset.seasonId !== seasonId
    ) {
      throw notFound("Preset not found");
    }

    return await withLatestTeam(ctx, preset);
  },
});

export const getEnemyPresetTeams = authenticatedQuery({
  args: {
    seasonId: v.id("pvpSeason"),
    presetId: v.optional(v.id("pvpEnemyPreset")),
  },
  handler: async (ctx, { seasonId, presetId }) => {
    await getSeasonForUser(ctx, seasonId);
    await validateEnemyPresetForMatch(ctx, presetId, seasonId);

    const preset = presetId ? await ctx.db.get(presetId) : null;

    return {
      preset,
      teams: await getUniqueEnemyTeamsForPreset(ctx, {
        seasonId,
        _id: presetId,
      }),
    };
  },
});

export const getEnemyPresetByName = authenticatedQuery({
  args: {
    seasonId: v.id("pvpSeason"),
    name: v.string(),
    opponentStudentRepId: v.optional(v.string()),
  },
  handler: async (ctx, { seasonId, name, opponentStudentRepId }) => {
    await getSeasonForUser(ctx, seasonId);

    return await findEnemyPresetByName(
      ctx,
      seasonId,
      name,
      opponentStudentRepId,
    );
  },
});

export const getEnemyPresetHistory = authenticatedQuery({
  args: {
    seasonId: v.id("pvpSeason"),
    presetId: v.optional(v.id("pvpEnemyPreset")),
  },
  handler: async (ctx, { seasonId, presetId }) => {
    await getSeasonForUser(ctx, seasonId);
    await validateEnemyPresetForMatch(ctx, presetId, seasonId);

    return {
      preset: presetId ? await ctx.db.get(presetId) : null,
      matches: await getOpponentMatches(ctx, seasonId, presetId),
    };
  },
});

export const getMatchById = authenticatedQuery({
  args: {
    seasonId: v.id("pvpSeason"),
    matchId: v.id("pvpMatchRecord"),
  },
  handler: async (ctx, { matchId, seasonId }) => {
    const match = await ctx.db.get(matchId);

    if (
      !match ||
      match.userId !== ctx.user._id ||
      match.seasonId !== seasonId
    ) {
      throw notFound("Match not found");
    }

    return match;
  },
});

export const recordMatch = authenticatedMutation({
  args: {
    seasonId: v.id("pvpSeason"),
    ...pvpMatchCreateArgs,
  },
  handler: async (
    ctx,
    {
      seasonId,
      date,
      ownRank,
      opponentName,
      opponentStudentRepId,
      enemyPresetId,
      autoCreateEnemyPreset,
      opponentRank,
      matchType,
      ownTeam,
      opponentTeam,
      result,
      videoUrl,
      includeInStatistics,
    },
  ) => {
    await getSeasonForUser(ctx, seasonId);

    validatePvpTeam(ownTeam, "Your team");
    validatePvpTeam(opponentTeam, "Opponent team");

    await validateEnemyPresetForMatch(ctx, enemyPresetId, seasonId);

    const savedOpponentName = autoCreateEnemyPreset
      ? opponentName?.trim() || undefined
      : opponentName;

    let savedEnemyPresetId = enemyPresetId;

    if (autoCreateEnemyPreset && savedOpponentName && !savedEnemyPresetId) {
      const preset = await findEnemyPresetByName(
        ctx,
        seasonId,
        savedOpponentName,
      );

      savedEnemyPresetId =
        preset?._id ??
        (await ctx.db.insert("pvpEnemyPreset", {
          userId: ctx.user._id,
          seasonId,
          name: savedOpponentName,
          opponentName: savedOpponentName,
          opponentStudentRepId,
        }));
    }

    const matchId = await ctx.db.insert("pvpMatchRecord", {
      userId: ctx.user._id,
      seasonId,
      date,
      ownRank,
      opponentName: savedOpponentName,
      opponentStudentRepId,
      enemyPresetId: savedEnemyPresetId,
      opponentRank,
      matchType,
      ownTeam,
      ownTeamKey: getPvpTeamKey(ownTeam),
      opponentTeam,
      opponentTeamKey: getPvpTeamKey(opponentTeam),
      result,
      videoUrl,
      includeInStatistics,
    });

    const match = await ctx.db.get(matchId);

    if (match) {
      await queueMatchStats(ctx, match);
    }

    await refreshEnemyPresetSummary(ctx, savedEnemyPresetId);

    return matchId;
  },
});

export const bulkImportMatches = staffMutation({
  args: {
    seasonId: v.id("pvpSeason"),
    matches: v.array(
      v.object({
        attackTeam: pvpStatsTeam,
        defenseTeam: pvpStatsTeam,
        attackWins: v.boolean(),
        videoUrl: v.optional(v.string()),
      }),
    ),
  },
  handler: async (ctx, { seasonId, matches }) => {
    if (matches.length > MAX_BULK_IMPORT_MATCHES) {
      throw invalid("Bulk imports are limited to 100 matches per batch.");
    }

    const season = await getOwnDoc(ctx, seasonId, "PVP log not found.");

    const date = Date.now();

    for (const imported of matches) {
      validatePvpTeam(imported.attackTeam, "Attack team");
      validatePvpTeam(imported.defenseTeam, "Defense team");

      const matchId = await ctx.db.insert("pvpMatchRecord", {
        userId: ctx.user._id,
        seasonId,
        date,
        matchType: "attack",
        ownTeam: imported.attackTeam,
        ownTeamKey: getPvpTeamKey(imported.attackTeam),
        opponentTeam: imported.defenseTeam,
        opponentTeamKey: getPvpTeamKey(imported.defenseTeam),
        result: imported.attackWins ? "win" : "loss",
        videoUrl: imported.videoUrl,
        includeInStatistics: true,
      });

      const match = await ctx.db.get(matchId);

      if (match) {
        await queueMatchStatsForSeason(ctx, match, season);
      }
    }

    return matches.length;
  },
});

export const clearSeasonMatches = staffMutation({
  args: {
    seasonId: v.id("pvpSeason"),
    cursor: v.optional(v.string()),
  },
  handler: async (ctx, { seasonId, cursor }) => {
    await getOwnDoc(ctx, seasonId, "PVP log not found.");

    const page = await ctx.db
      .query("pvpMatchRecord")
      .withIndex("by_seasonId", (q) => q.eq("seasonId", seasonId))
      .paginate({
        numItems: 100,
        cursor: cursor ?? null,
      });

    const presetIds = new Set<Id<"pvpEnemyPreset">>();

    for (const match of page.page) {
      await queueMatchRemoval(ctx, match._id);
      await ctx.db.delete(match._id);

      if (match.enemyPresetId) {
        presetIds.add(match.enemyPresetId);
      }
    }

    for (const presetId of presetIds) {
      await refreshEnemyPresetSummary(ctx, presetId);
    }

    return {
      deleted: page.page.length,
      isDone: page.isDone,
      continueCursor: page.continueCursor,
    };
  },
});

export const updateMatch = authenticatedMutation({
  args: {
    matchId: v.id("pvpMatchRecord"),
    ...pvpMatchUpdateArgs,
  },
  handler: async (
    ctx,
    {
      matchId,
      date,
      ownRank,
      opponentName,
      opponentStudentRepId,
      enemyPresetId,
      opponentRank,
      matchType,
      ownTeam,
      opponentTeam,
      result,
      videoUrl,
      includeInStatistics,
    },
  ) => {
    const match = await getOwnDoc(ctx, matchId, "Match not found");

    const next = {
      date: date ?? match.date,
      ownRank: ownRank ?? match.ownRank,
      opponentName: opponentName ?? match.opponentName,
      opponentStudentRepId: opponentStudentRepId ?? match.opponentStudentRepId,
      enemyPresetId: enemyPresetId ?? match.enemyPresetId,
      opponentRank: opponentRank ?? match.opponentRank,
      matchType: matchType ?? match.matchType,
      ownTeam: ownTeam ?? match.ownTeam,
      opponentTeam: opponentTeam ?? match.opponentTeam,
      result: result ?? match.result,
      videoUrl: videoUrl ?? match.videoUrl,
      includeInStatistics:
        includeInStatistics ?? match.includeInStatistics ?? false,
    };

    validatePvpTeam(next.ownTeam, "Your team");
    validatePvpTeam(next.opponentTeam, "Opponent team");

    await validateEnemyPresetForMatch(ctx, next.enemyPresetId, match.seasonId);

    await ctx.db.patch(matchId, {
      ...next,
      ownTeamKey: ownTeam ? getPvpTeamKey(ownTeam) : match.ownTeamKey,
      opponentTeamKey: opponentTeam
        ? getPvpTeamKey(opponentTeam)
        : match.opponentTeamKey,
    });

    await queueMatchStats(ctx, {
      ...match,
      ...next,
    });

    const previousEnemyPresetId = match.enemyPresetId;
    const nextEnemyPresetId = next.enemyPresetId;

    await refreshEnemyPresetSummary(ctx, previousEnemyPresetId);

    if (nextEnemyPresetId !== previousEnemyPresetId) {
      await refreshEnemyPresetSummary(ctx, nextEnemyPresetId);
    }

    return await ctx.db.get(matchId);
  },
});

export const deleteMatch = authenticatedMutation({
  args: {
    matchId: v.id("pvpMatchRecord"),
  },
  handler: async (ctx, { matchId }) => {
    const match = await getOwnDoc(ctx, matchId, "Match not found");

    await queueMatchRemoval(ctx, matchId);
    await ctx.db.delete(matchId);
    await refreshEnemyPresetSummary(ctx, match.enemyPresetId);
  },
});

export const deleteSeason = authenticatedMutation({
  args: {
    seasonId: v.id("pvpSeason"),
  },
  handler: async (ctx, { seasonId }) => {
    await getSeasonForUser(ctx, seasonId);

    const matches = await ctx.db
      .query("pvpMatchRecord")
      .withIndex("by_seasonId", (q) => q.eq("seasonId", seasonId))
      .collect();

    for (const match of matches) {
      await queueMatchRemoval(ctx, match._id);
      await ctx.db.delete(match._id);
    }

    const formationPresets = await ctx.db
      .query("pvpFormationPreset")
      .withIndex("by_seasonId", (q) => q.eq("seasonId", seasonId))
      .collect();

    await deleteDocs(ctx, formationPresets);

    const enemyPresets = await ctx.db
      .query("pvpEnemyPreset")
      .withIndex("by_seasonId", (q) => q.eq("seasonId", seasonId))
      .collect();

    await deleteDocs(ctx, enemyPresets);

    const enemyTeams = await ctx.db
      .query("pvpEnemyTeam")
      .withIndex("by_seasonId", (q) => q.eq("seasonId", seasonId))
      .collect();

    await deleteDocs(ctx, enemyTeams);

    const rebuild = await ctx.db
      .query("pvpStatsRebuild")
      .withIndex("by_seasonId", (q) => q.eq("seasonId", seasonId))
      .unique();

    if (rebuild) {
      await ctx.db.delete(rebuild._id);
    }

    await ctx.db.delete(seasonId);
  },
});

export const createFormationPreset = authenticatedMutation({
  args: {
    seasonId: v.id("pvpSeason"),
    ...pvpFormationPresetCreateArgs,
  },
  handler: async (ctx, { seasonId, name, matchType, team, usedByMe }) => {
    await getSeasonForUser(ctx, seasonId);

    return await ctx.db.insert("pvpFormationPreset", {
      userId: ctx.user._id,
      seasonId,
      name: name.trim(),
      matchType,
      team: withoutDamage(team),
      teamKey: getPvpTeamKey(team),
      usedByMe,
    });
  },
});

export const updateFormationPreset = authenticatedMutation({
  args: {
    presetId: v.id("pvpFormationPreset"),
    ...pvpFormationPresetUpdateArgs,
  },
  handler: async (ctx, { presetId, name, matchType, team, usedByMe }) => {
    const preset = await getOwnDoc(ctx, presetId, "Preset not found");

    await ctx.db.patch(presetId, {
      name: name?.trim() ?? preset.name,
      matchType: matchType ?? preset.matchType,
      team: team ? withoutDamage(team) : preset.team,
      teamKey: team ? getPvpTeamKey(team) : preset.teamKey,
      usedByMe: usedByMe ?? preset.usedByMe,
    });
  },
});

export const deleteFormationPreset = authenticatedMutation({
  args: {
    presetId: v.id("pvpFormationPreset"),
  },
  handler: async (ctx, { presetId }) => {
    await getOwnDoc(ctx, presetId, "Preset not found");
    await ctx.db.delete(presetId);
  },
});

export const createEnemyPreset = authenticatedMutation({
  args: {
    seasonId: v.id("pvpSeason"),
    ...pvpEnemyPresetCreateArgs,
  },
  handler: async (ctx, args) => {
    await getSeasonForUser(ctx, args.seasonId);

    return await ctx.db.insert("pvpEnemyPreset", {
      userId: ctx.user._id,
      seasonId: args.seasonId,
      name: args.name.trim(),
      opponentName: args.opponentName,
      opponentStudentRepId: args.opponentStudentRepId,
    });
  },
});

export const updateEnemyPreset = authenticatedMutation({
  args: {
    presetId: v.id("pvpEnemyPreset"),
    ...pvpEnemyPresetUpdateArgs,
  },
  handler: async (ctx, { presetId, ...changes }) => {
    const preset = await getOwnDoc(ctx, presetId, "Preset not found");

    await ctx.db.patch(presetId, {
      ...changes,
      name: changes.name?.trim() ?? preset.name,
    });
  },
});

async function mergeManualEnemyTeams(
  ctx: MutationCtx,
  seasonId: Id<"pvpSeason">,
  sourcePresetId: Id<"pvpEnemyPreset">,
  targetPresetId?: Id<"pvpEnemyPreset">,
) {
  const teams = [
    ...(await getManualEnemyTeams(ctx, seasonId, targetPresetId)),
    ...(await getManualEnemyTeams(ctx, seasonId, sourcePresetId)),
  ];

  const byKey = new Map<string, (typeof teams)[number]>();

  for (const team of teams) {
    const teamKey = getPvpTeamKey(team.team);
    const existing = byKey.get(teamKey);

    if (!existing) {
      await ctx.db.patch(team._id, {
        enemyPresetId: targetPresetId,
        teamKey,
      });

      byKey.set(teamKey, team);
      continue;
    }

    const roles = new Set<PVPMatchType>();

    mergeEnemyRoles(roles, existing.matchType);
    mergeEnemyRoles(roles, team.matchType);

    const newest = team.updatedAt > existing.updatedAt ? team : existing;

    const merged = {
      ...existing,
      teamKey,
      team: newest.team,
      updatedAt: newest.updatedAt,
      matchType: roleFromSet(roles),
    };

    await ctx.db.patch(existing._id, {
      teamKey,
      team: merged.team,
      updatedAt: merged.updatedAt,
      matchType: merged.matchType,
    });

    await ctx.db.delete(team._id);

    byKey.set(teamKey, merged);
  }
}

export const mergeEnemyPresets = authenticatedMutation({
  args: {
    sourcePresetId: v.id("pvpEnemyPreset"),
    targetPresetId: v.id("pvpEnemyPreset"),
  },
  handler: async (ctx, { sourcePresetId, targetPresetId }) => {
    if (sourcePresetId === targetPresetId) {
      throw invalid("Choose a different opponent preset");
    }

    const source = await getOwnDoc(ctx, sourcePresetId, "Preset not found");

    await getSeasonForUser(ctx, source.seasonId);
    await validateEnemyPresetForMatch(ctx, targetPresetId, source.seasonId);

    const matches = await getOpponentMatches(
      ctx,
      source.seasonId,
      sourcePresetId,
    );

    for (const match of matches) {
      await ctx.db.patch(match._id, {
        enemyPresetId: targetPresetId,
      });
    }

    await mergeManualEnemyTeams(
      ctx,
      source.seasonId,
      sourcePresetId,
      targetPresetId,
    );

    await ctx.db.delete(sourcePresetId);
    await refreshEnemyPresetSummary(ctx, targetPresetId);

    return targetPresetId;
  },
});

export const anonymizeEnemyPreset = authenticatedMutation({
  args: {
    presetId: v.id("pvpEnemyPreset"),
  },
  handler: async (ctx, { presetId }) => {
    const preset = await getOwnDoc(ctx, presetId, "Preset not found");

    await getSeasonForUser(ctx, preset.seasonId);

    const matches = await getOpponentMatches(ctx, preset.seasonId, presetId);

    for (const match of matches) {
      await ctx.db.patch(match._id, {
        enemyPresetId: undefined,
        opponentName: undefined,
        opponentStudentRepId: undefined,
      });
    }

    await mergeManualEnemyTeams(ctx, preset.seasonId, presetId);
    await ctx.db.delete(presetId);
  },
});

export const deleteEnemyPreset = authenticatedMutation({
  args: {
    presetId: v.id("pvpEnemyPreset"),
  },
  handler: async (ctx, { presetId }) => {
    await getOwnDoc(ctx, presetId, "Preset not found");

    const matches = await ctx.db
      .query("pvpMatchRecord")
      .withIndex("by_enemyPresetId_date", (q) =>
        q.eq("enemyPresetId", presetId),
      )
      .collect();

    for (const match of matches) {
      await ctx.db.patch(match._id, {
        enemyPresetId: undefined,
      });
    }

    const teams = await ctx.db
      .query("pvpEnemyTeam")
      .withIndex("by_enemyPresetId", (q) => q.eq("enemyPresetId", presetId))
      .collect();

    await deleteDocs(ctx, teams);

    await ctx.db.delete(presetId);
  },
});

export const getEnemyTeam = authenticatedQuery({
  args: {
    seasonId: v.id("pvpSeason"),
    teamId: v.id("pvpEnemyTeam"),
  },
  handler: async (ctx, { seasonId, teamId }) => {
    const team = await ctx.db.get(teamId);

    if (!team || team.userId !== ctx.user._id || team.seasonId !== seasonId) {
      throw notFound("Team not found");
    }

    return team;
  },
});

export const createEnemyTeam = authenticatedMutation({
  args: {
    seasonId: v.id("pvpSeason"),
    ...pvpEnemyTeamCreateArgs,
  },
  handler: async (ctx, args) => {
    await getSeasonForUser(ctx, args.seasonId);
    await validateEnemyPresetForMatch(ctx, args.enemyPresetId, args.seasonId);

    if (!args.team.some((item) => item.studentId)) {
      throw invalid("Team must contain at least one student");
    }

    const team = withoutDamage(args.team);
    const teamKey = getPvpTeamKey(team);

    const existing = await findManualEnemyTeam(
      ctx,
      args.seasonId,
      args.enemyPresetId,
      teamKey,
    );

    const updatedAt = Date.now();

    if (existing) {
      await ctx.db.patch(existing._id, {
        team,
        matchType: combinedRole(existing.matchType, args.matchType),
        updatedAt,
      });

      await refreshEnemyPresetSummary(ctx, args.enemyPresetId);

      return existing._id;
    }

    const teamId = await ctx.db.insert("pvpEnemyTeam", {
      userId: ctx.user._id,
      seasonId: args.seasonId,
      enemyPresetId: args.enemyPresetId,
      teamKey,
      team,
      matchType: args.matchType,
      updatedAt,
    });

    await refreshEnemyPresetSummary(ctx, args.enemyPresetId);

    return teamId;
  },
});

export const updateEnemyTeam = authenticatedMutation({
  args: {
    teamId: v.id("pvpEnemyTeam"),
    ...pvpEnemyTeamUpdateArgs,
  },
  handler: async (ctx, args) => {
    const current = await getOwnDoc(ctx, args.teamId, "Team not found");

    if (args.team && !args.team.some((item) => item.studentId)) {
      throw invalid("Team must contain at least one student");
    }

    const team = args.team ? withoutDamage(args.team) : current.team;
    const teamKey = getPvpTeamKey(team);

    const collision =
      getPvpTeamKey(current.team) === teamKey
        ? null
        : await findManualEnemyTeam(
            ctx,
            current.seasonId,
            current.enemyPresetId,
            teamKey,
          );

    if (collision) {
      await ctx.db.patch(collision._id, {
        matchType: combinedRole(
          collision.matchType,
          args.matchType ?? current.matchType,
        ),
        team,
        updatedAt: Date.now(),
      });

      await ctx.db.delete(current._id);
      await refreshEnemyPresetSummary(ctx, current.enemyPresetId);

      return collision._id;
    }

    await ctx.db.patch(current._id, {
      team,
      teamKey,
      matchType: args.matchType ?? current.matchType,
      updatedAt: Date.now(),
    });

    await refreshEnemyPresetSummary(ctx, current.enemyPresetId);

    return current._id;
  },
});

export const deleteEnemyTeam = authenticatedMutation({
  args: {
    teamId: v.id("pvpEnemyTeam"),
  },
  handler: async (ctx, { teamId }) => {
    const team = await getOwnDoc(ctx, teamId, "Team not found");

    await ctx.db.delete(teamId);
    await refreshEnemyPresetSummary(ctx, team.enemyPresetId);
  },
});
