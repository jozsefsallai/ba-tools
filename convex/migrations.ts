import { Migrations } from "@convex-dev/migrations";
import { LATEST_PVP_SEASON_BY_SERVER, type PVPMatchType } from "@/lib/types";
import { components, internal } from "~convex/api";
import type { DataModel } from "~convex/dataModel";
import {
  latestCreationTime,
  mergeEnemyRoles,
  roleFromSet,
} from "./lib/pvpEnemies";
import { getPvpVideoUrl } from "./lib/pvpVideo";
import { getPvpTeamKey, getTeamKey, type TeamMember } from "./lib/teamKey";
import { getEnemyPresetSummary } from "./pvp";
import { queueMatchStatsForSeason, queueSeasonRebuild } from "./pvpStats";
import schema from "./schema";

const LEGACY_PVP_AGGREGATE_TRAIT_FIELDS = [
  "attackTeam",
  "defenseTeam",
] as const;

export const migrations = new Migrations<DataModel, typeof schema>(
  components.migrations,
  {
    schema,
  },
);

function studentIdAt(team: unknown[], index: number) {
  return (
    team[index] as
      | {
          studentId?: unknown;
        }
      | undefined
  )?.studentId;
}

export const backfillPvpFormationPresetTeamKeys = migrations.define({
  table: "pvpFormationPreset",
  migrateOne: async (_ctx, preset) => ({
    teamKey: preset.teamKey ?? getTeamKey(preset.team),
  }),
});

export const backfillPvpEnemyTeamKeys = migrations.define({
  table: "pvpEnemyTeam",
  migrateOne: async (_ctx, team) => ({
    teamKey: team.teamKey ?? getTeamKey(team.team),
  }),
});

export const backfillPvpMatchTeamKeys = migrations.define({
  table: "pvpMatchRecord",
  migrateOne: async (_ctx, match) => ({
    ownTeamKey: match.ownTeamKey ?? getTeamKey(match.ownTeam),
    opponentTeamKey: match.opponentTeamKey ?? getTeamKey(match.opponentTeam),
  }),
});

export const backfillPvpEnemyPresetRecency = migrations.define({
  table: "pvpEnemyPreset",
  migrateOne: async (ctx, preset) => {
    const matches = await ctx.db
      .query("pvpMatchRecord")
      .withIndex("by_enemyPresetId_date", (q) =>
        q.eq("enemyPresetId", preset._id),
      )
      .collect();

    return {
      lastRecordedAt: latestCreationTime(matches),
    };
  },
});

export const backfillPvpEnemyPresetLatestTeam = migrations.define({
  table: "pvpEnemyPreset",
  migrateOne: async (ctx, preset) =>
    preset.latestTeam === undefined
      ? await getEnemyPresetSummary(ctx, preset)
      : undefined,
});

export const runPvpTeamKeyBackfill = migrations.runner([
  internal.migrations.backfillPvpFormationPresetTeamKeys,
  internal.migrations.backfillPvpEnemyTeamKeys,
  internal.migrations.backfillPvpMatchTeamKeys,
  internal.migrations.backfillPvpEnemyPresetRecency,
]);

export const runPvpEnemyPresetLatestTeamBackfill = migrations.runner([
  internal.migrations.backfillPvpEnemyPresetLatestTeam,
]);

export const rekeyPvpFormationPresets = migrations.define({
  table: "pvpFormationPreset",
  migrateOne: async (_ctx, preset) => ({
    teamKey: getPvpTeamKey(preset.team),
  }),
});

export const rekeyPvpMatches = migrations.define({
  table: "pvpMatchRecord",
  migrateOne: async (_ctx, match) => ({
    ownTeamKey: getPvpTeamKey(match.ownTeam),
    opponentTeamKey: getPvpTeamKey(match.opponentTeam),
  }),
});

export const rekeyPvpEnemyTeams = migrations.define({
  table: "pvpEnemyTeam",
  migrateOne: async (ctx, team) => {
    const current = await ctx.db.get(team._id);

    if (!current) {
      return;
    }

    const teamKey = getPvpTeamKey(current.team);

    const siblings = (
      await ctx.db
        .query("pvpEnemyTeam")
        .withIndex("by_seasonId_enemyPresetId", (q) =>
          q
            .eq("seasonId", current.seasonId)
            .eq("enemyPresetId", current.enemyPresetId),
        )
        .collect()
    ).filter((item) => getPvpTeamKey(item.team) === teamKey);

    if (siblings.length <= 1) {
      return {
        teamKey,
      };
    }

    const newest = siblings.reduce((best, item) =>
      item.updatedAt > best.updatedAt ? item : best,
    );

    const roles = new Set<PVPMatchType>();

    for (const item of siblings) {
      mergeEnemyRoles(roles, item.matchType);
    }

    const keeper = siblings[0];

    for (const duplicate of siblings.slice(1)) {
      await ctx.db.delete(duplicate._id);
    }

    await ctx.db.patch(keeper._id, {
      teamKey,
      team: newest.team,
      updatedAt: newest.updatedAt,
      matchType: roleFromSet(roles),
    });
  },
});

export const runPvpTeamRekey = migrations.runner([
  internal.migrations.rekeyPvpFormationPresets,
  internal.migrations.rekeyPvpMatches,
  internal.migrations.rekeyPvpEnemyTeams,
]);

export const backfillPvpStatsVideos = migrations.define({
  table: "pvpStatsContribution",
  migrateOne: async (ctx, contribution) => {
    const match = await ctx.db.get(contribution.matchId);

    return {
      videoUrl: getPvpVideoUrl(match?.videoUrl),
    };
  },
});

export const runPvpVideoBackfill = migrations.runner([
  internal.migrations.backfillPvpStatsVideos,
]);

export const compactPvpStatsAggregateTraits = migrations.define({
  table: "pvpStatsAggregate",
  migrateOne: async (ctx, doc) => {
    const source = doc as Record<string, unknown>;

    const next = {
      ...source,
    };

    let changed = false;

    const attackTeam = Array.isArray(source.attackTeam)
      ? source.attackTeam
      : [];

    const defenseTeam = Array.isArray(source.defenseTeam)
      ? source.defenseTeam
      : [];

    function setSideFields(team: unknown[], side: "attack" | "defense") {
      const prefix = side === "attack" ? "a" : "d";
      const specialPrefix = side === "attack" ? "attack" : "defense";

      for (let index = 0; index < 4; index += 1) {
        const position = index + 1;

        const teamStudentId = studentIdAt(team, index);

        const studentId =
          source[`${prefix}${position}StudentId`] ??
          (typeof teamStudentId === "string" ? teamStudentId : undefined);

        if (
          studentId !== undefined &&
          source[`${prefix}${position}StudentId`] === undefined
        ) {
          next[`${prefix}${position}StudentId`] = studentId;
          changed = true;
        }
      }

      for (const [offset, field] of [
        [
          4,
          `${specialPrefix}S1StudentId`,
        ],
        [
          5,
          `${specialPrefix}S2StudentId`,
        ],
      ] as const) {
        const studentId = studentIdAt(team, offset);

        if (typeof studentId === "string" && source[field] === undefined) {
          next[field] = studentId;
          changed = true;
        }
      }

      const specialKeyField = `${specialPrefix}SpecialTeamKey`;

      if (source[specialKeyField] === undefined && team.length >= 6) {
        next[specialKeyField] = getTeamKey(team.slice(4) as TeamMember[]);

        changed = true;
      }
    }

    setSideFields(attackTeam, "attack");
    setSideFields(defenseTeam, "defense");

    for (const field of LEGACY_PVP_AGGREGATE_TRAIT_FIELDS) {
      if (field in source) {
        changed = true;
        delete next[field];
      }
    }

    if (changed) {
      const compact = Object.fromEntries(
        Object.entries(next).filter(
          ([field]) => field !== "_id" && field !== "_creationTime",
        ),
      );

      await ctx.db.replace(doc._id, compact as any);
    }
  },
});

export const runPvpStatsAggregateTraitCompaction = migrations.runner([
  internal.migrations.compactPvpStatsAggregateTraits,
]);

export const requeuePvpStatsSpecialOrder = migrations.define({
  table: "pvpMatchRecord",
  batchSize: 25,
  migrateOne: async (ctx, match) => {
    const season = await ctx.db.get(match.seasonId);

    await queueMatchStatsForSeason(ctx, match, season);
  },
});

export const runPvpStatsSpecialOrderBackfill = migrations.runner([
  internal.migrations.requeuePvpStatsSpecialOrder,
]);

export const clampPvpSeasonNumbersToServer = migrations.define({
  table: "pvpSeason",
  migrateOne: async (ctx, season) => {
    const latest = LATEST_PVP_SEASON_BY_SERVER[season.gameServer];

    if (season.seasonNumber === undefined || season.seasonNumber <= latest) {
      return;
    }

    await ctx.db.patch(season._id, {
      seasonNumber: latest,
    });

    await queueSeasonRebuild(ctx, season._id);
  },
});

export const runPvpSeasonServerClamp = migrations.runner([
  internal.migrations.clampPvpSeasonNumbersToServer,
]);
