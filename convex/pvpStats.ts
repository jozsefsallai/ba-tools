import {
  paginationOptsValidator,
  paginationResultValidator,
} from "convex/server";
import { type Infer, v } from "convex/values";
import { PVP_COUNTER_RANGES, PVP_SEASONS } from "@/lib/types";
import { internal } from "~convex/api";
import type { Doc, Id } from "~convex/dataModel";
import {
  internalAction,
  internalMutation,
  type MutationCtx,
  type QueryCtx,
  query,
} from "~convex/server";
import { invalid } from "./lib/errors";
import { getHiddenTeamsReport } from "./lib/pvpHiddenTeams";
import { rankingIdentity, wilsonInterval } from "./lib/pvpRankings";
import { getPvpVideoUrl } from "./lib/pvpVideo";
import {
  canonicalPvpTeam,
  getPvpTeamKey,
  getTeamKey,
  type TeamMember,
} from "./lib/teamKey";
import {
  pvpMatchType,
  pvpSeasonNumber,
  pvpStatsTeam,
  type pvpStudentUsage,
} from "./schema";

export const PVP_STATS_REFRESH_INTERVAL_HOURS = 12;

const PVP_STATS_REFRESH_INTERVAL_MS =
  PVP_STATS_REFRESH_INTERVAL_HOURS * 60 * 60 * 1000;

// A run whose heartbeat is older than this is treated as dead and replaced.
const STALE_REFRESH_MS = 20 * 60_000;

const BATCH_SIZE = 100;
const MAX_SEARCH_ROWS_READ = 500;

// About 4 MB
const MAX_HIDDEN_TEAMS_ROWS_READ = 5000;
const LISTED_HIDDEN_TEAMS = 20;
const LISTED_HIDDEN_STUDENTS = 12;

// Keep made-up students from growing a document past Convex's size limit, which
// would stop the whole refresh.
const MAX_STUDENT_ID_LENGTH = 64;
const MAX_COUNTED_STUDENTS = 1000;

const STRIKER_SLOTS = 4;
const RANKING_BATCH_SIZE = 50;

const DEFENSE_TRAIT_FIELDS = [
  {
    studentId: "d1StudentId",
    range: "d1Range",
    tank: "d1Tank",
  },
  {
    studentId: "d2StudentId",
    range: "d2Range",
    tank: "d2Tank",
  },
  {
    studentId: "d3StudentId",
    range: "d3Range",
    tank: "d3Tank",
  },
  {
    studentId: "d4StudentId",
    range: "d4Range",
    tank: "d4Tank",
  },
] as const;

const ATTACK_STUDENT_FIELDS = [
  "a1StudentId",
  "a2StudentId",
  "a3StudentId",
  "a4StudentId",
  "attackS1StudentId",
  "attackS2StudentId",
] as const;

const FORMATION_STUDENT_FIELDS = [
  "s1StudentId",
  "s2StudentId",
  "s3StudentId",
  "s4StudentId",
  "s5StudentId",
  "s6StudentId",
] as const;

const RANKING_INDEX_BY_SORT = {
  confidence: "by_confidence",
  battles: "by_total",
  winRateDesc: "by_rate",
  winRateAsc: "by_rate",
} as const;

type Team = TeamMember[];

type PvpSeasonNumber = Infer<typeof pvpSeasonNumber>;

type SearchSlot = Infer<typeof searchSlotValidator>;

type StudentMetadata = Infer<typeof studentMetadataValidator>;

type StudentApiRecord = {
  id: string;
  range: number;
  combatRole: string;
};

type SearchAnchor = NonNullable<ReturnType<typeof getSearchAnchor>>;

type RankedAggregatesOptions = {
  seasonNumber: PvpSeasonNumber;
  defenseTeamKey?: string;
  // Undefined when a special slot is "any", which the indexes keyed by the
  // specials can't serve
  defenseSpecialKey?: string;
  similarityTraits?: {
    range: number;
    tank: boolean;
  }[];
  anchor: SearchAnchor | null;
};

type FormationTotals = {
  seasonNumber: PvpSeasonNumber;
  role: Infer<typeof pvpMatchType>;
  formationKey: string;
  team: Team;
  wins: number;
  total: number;
};

type StudentUsage = Infer<typeof pvpStudentUsage>;

type SeasonUsage = {
  battles: number;
  attackWins: number;
  students: Map<string, StudentUsage>;
};

type UsageChanges = Map<PvpSeasonNumber, SeasonUsage>;

type FetchedStudents = {
  studentIds: string[];
  metadata: StudentMetadata[];
};

type ProcessPendingOptions = {
  metadata: Map<string, StudentMetadata>;
  knownStudentIds: Set<string> | null;
  usageChanges: UsageChanges;
};

type CountedBattles = {
  seasonNumber: PvpSeasonNumber;
  attackTeam: Team;
  defenseTeam: Team;
  total: number;
  wins: number;
};

const searchSlotValidator = v.object({
  studentId: v.optional(v.string()),
  range: v.optional(v.number()),
  tank: v.optional(v.boolean()),
  any: v.optional(v.literal(true)),
});

const searchModeValidator = v.union(v.literal("primary"), v.literal("similar"));

const studentMetadataValidator = v.object({
  studentId: v.string(),
  range: v.number(),
  isTank: v.boolean(),
});

function hasStrikerStudent(team: Team) {
  return team.slice(0, 4).some((item) => Boolean(item.studentId));
}

function getStudentIds(team: Team) {
  return team.flatMap((item) =>
    item.studentId
      ? [
          item.studentId,
        ]
      : [],
  );
}

function hasDuplicateStudentIds(team: Team) {
  const ids = getStudentIds(team);
  return ids.length !== new Set(ids).size;
}

function hasAnySpecial(team: SearchSlot[]) {
  return team.slice(4).some((slot) => slot.any === true);
}

function hasMisplacedAny(team: SearchSlot[]) {
  return team.some(
    (slot, index) => slot.any && (index < 4 || slot.studentId !== undefined),
  );
}

function hasSearchCriterion(slot: SearchSlot) {
  return (
    Boolean(slot.studentId) || slot.range !== undefined || slot.tank === true
  );
}

function hasInvalidTankCriterion(slot: SearchSlot) {
  return !slot.studentId && slot.tank !== undefined && slot.tank !== true;
}

function isSupportedCounterRange(range: number) {
  return PVP_COUNTER_RANGES.includes(
    range as (typeof PVP_COUNTER_RANGES)[number],
  );
}

function hasUnsupportedRangeCriterion(slot: SearchSlot) {
  return slot.range !== undefined && !isSupportedCounterRange(slot.range);
}

function isValidSpecialSearchSlot(slot: SearchSlot) {
  return (
    slot.range === undefined &&
    slot.tank === undefined &&
    (slot.studentId === undefined || Boolean(slot.studentId))
  );
}

function hasCompleteSimilarityMetadataSlot(slot: SearchSlot) {
  return (
    !slot.studentId ||
    (slot.range !== undefined &&
      slot.range > 0 &&
      typeof slot.tank === "boolean")
  );
}

function isSimilarityIndexableSlot(slot: SearchSlot, index: number) {
  return (
    index >= 4 ||
    Boolean(slot.studentId) ||
    (slot.range === undefined && slot.tank === undefined)
  );
}

function isExactSearchSlot(slot: SearchSlot, index: number) {
  if (index >= 4) {
    return slot.any === undefined;
  }

  return (
    slot.studentId !== undefined ||
    (slot.range === undefined && slot.tank === undefined)
  );
}

function hasCompleteSimilarityMetadata(team: SearchSlot[]) {
  return team.slice(0, 4).every(hasCompleteSimilarityMetadataSlot);
}

function isSimilarityIndexableSearch(team: SearchSlot[]) {
  return team.every(isSimilarityIndexableSlot);
}

function isExactDefenseSearch(team: SearchSlot[]) {
  return team.every(isExactSearchSlot);
}

function isStudentApiRecord(value: unknown): value is StudentApiRecord {
  if (!value || typeof value !== "object") {
    return false;
  }

  const record = value as Record<string, unknown>;

  return (
    typeof record.id === "string" &&
    typeof record.range === "number" &&
    typeof record.combatRole === "string"
  );
}

function hasValidStudentMetadataRecords(
  value: unknown,
): value is StudentApiRecord[] {
  return Array.isArray(value) && value.every(isStudentApiRecord);
}

function hasDuplicateStudentApiRecordIds(records: StudentApiRecord[]) {
  const ids = records.map((student) => student.id);
  return ids.length !== new Set(ids).size;
}

function toStudentIdTeam<
  T extends {
    studentId?: string;
  },
>(team: T[]): Team {
  return team.map((item) => ({
    studentId: item.studentId,
  }));
}

function getSpecialTeamKey(team: Team) {
  return getTeamKey(canonicalPvpTeam(team).slice(4));
}

function getTeamProjection(
  team: Team,
  metadata: Map<string, StudentMetadata>,
  side: "attack" | "defense",
) {
  const canonical = canonicalPvpTeam(team);

  const traits = canonical
    .slice(0, 4)
    .map(({ studentId }) => (studentId ? metadata.get(studentId) : undefined));

  const ids = canonical.slice(0, 4).map(({ studentId }) => studentId);
  const ranges = traits.map((item) => item?.range);
  const tanks = traits.map((item) => item?.isTank);
  const prefix = side === "attack" ? "a" : "d";
  const specialPrefix = side === "attack" ? "attack" : "defense";

  const projection = {
    [`${prefix}1StudentId`]: ids[0],
    [`${prefix}2StudentId`]: ids[1],
    [`${prefix}3StudentId`]: ids[2],
    [`${prefix}4StudentId`]: ids[3],
    [`${specialPrefix}S1StudentId`]: canonical[4]?.studentId,
    [`${specialPrefix}S2StudentId`]: canonical[5]?.studentId,
    [`${specialPrefix}SpecialTeamKey`]: getSpecialTeamKey(team),
  };

  return {
    ...projection,
    ...(metadata.size > 0
      ? {
          [`${prefix}1Range`]: ranges[0] ?? 0,
          [`${prefix}1Tank`]: tanks[0] ?? false,
          [`${prefix}2Range`]: ranges[1] ?? 0,
          [`${prefix}2Tank`]: tanks[1] ?? false,
          [`${prefix}3Range`]: ranges[2] ?? 0,
          [`${prefix}3Tank`]: tanks[2] ?? false,
          [`${prefix}4Range`]: ranges[3] ?? 0,
          [`${prefix}4Tank`]: tanks[3] ?? false,
        }
      : {}),
  };
}

function getAggregateTraits(
  attackTeam: Team,
  defenseTeam: Team,
  metadata: Map<string, StudentMetadata>,
) {
  return {
    ...getTeamProjection(attackTeam, metadata, "attack"),
    ...getTeamProjection(defenseTeam, metadata, "defense"),
  };
}

function getStoredTeam(item: any, side: "attack" | "defense"): Team {
  const prefix = side === "attack" ? "a" : "d";
  const specialPrefix = side === "attack" ? "attack" : "defense";

  const projected = [
    {
      studentId: item[`${prefix}1StudentId`],
    },
    {
      studentId: item[`${prefix}2StudentId`],
    },
    {
      studentId: item[`${prefix}3StudentId`],
    },
    {
      studentId: item[`${prefix}4StudentId`],
    },
    {
      studentId: item[`${specialPrefix}S1StudentId`],
    },
    {
      studentId: item[`${specialPrefix}S2StudentId`],
    },
  ];

  const legacy: Team | undefined = item[`${side}Team`];

  return projected.map((slot, index) => ({
    studentId: slot.studentId ?? legacy?.[index]?.studentId,
  }));
}

function validSearchTeam(team: SearchSlot[]) {
  const strikerSlots = team.slice(0, 4);
  const specialSlots = team.slice(4);
  const hasStrikerCriterion = strikerSlots.some(hasSearchCriterion);

  if (team.length !== 6 || !hasStrikerCriterion) {
    return false;
  }

  if (hasDuplicateStudentIds(team)) {
    return false;
  }

  const hasInvalidTank = strikerSlots.some(hasInvalidTankCriterion);

  if (hasInvalidTank) {
    return false;
  }

  const hasUnsupportedRange = strikerSlots.some(hasUnsupportedRangeCriterion);

  if (hasUnsupportedRange || hasMisplacedAny(team)) {
    return false;
  }

  return specialSlots.every(isValidSpecialSearchSlot);
}

// Specials are stored sorted by student id, empty first, so the special that
// isn't "any" can be in either field, unless it's empty. Exclusion teams may
// leave the specials out, which only constrains the ones given.
function getSpecialFilter(q: any, specials: SearchSlot[]) {
  const [first, second] = specials;

  if (!second) {
    return !first || first.any
      ? q.eq(true, true)
      : q.eq(q.field("defenseS1StudentId"), first.studentId);
  }

  if (first.any && second.any) {
    return q.eq(true, true);
  }

  if (!first.any && !second.any) {
    const [s1, s2] = [
      first.studentId ?? "",
      second.studentId ?? "",
    ].sort();

    return q.and(
      q.eq(q.field("defenseS1StudentId"), s1 || undefined),
      q.eq(q.field("defenseS2StudentId"), s2 || undefined),
    );
  }

  const studentId = first.any ? second.studentId : first.studentId;

  if (!studentId) {
    return q.eq(q.field("defenseS1StudentId"), undefined);
  }

  return q.or(
    q.eq(q.field("defenseS1StudentId"), studentId),
    q.eq(q.field("defenseS2StudentId"), studentId),
  );
}

function getSearchTeamFilter(q: any, team: SearchSlot[], similar = false) {
  return q.and(
    getSpecialFilter(q, team.slice(4)),
    ...team.slice(0, 4).map((slot, index) => {
      const fields = DEFENSE_TRAIT_FIELDS[index];

      if (similar && slot.studentId) {
        return q.and(
          q.eq(q.field(fields.range), slot.range),
          q.eq(q.field(fields.tank), slot.tank),
        );
      }

      if (slot.studentId) {
        return q.eq(q.field(fields.studentId), slot.studentId);
      }

      if (slot.range !== undefined) {
        return q.eq(q.field(fields.range), slot.range);
      }

      if (slot.tank === true) {
        return q.eq(q.field(fields.tank), true);
      }

      return q.eq(q.field(fields.studentId), undefined);
    }),
  );
}

function getSearchAnchor(team: SearchSlot[]) {
  for (let index = 0; index < 4; index += 1) {
    const slot = team[index];

    if (slot.studentId) {
      return {
        index,
        kind: "student_id",
        value: slot.studentId,
      } as const;
    }
  }

  for (let index = 0; index < 4; index += 1) {
    const slot = team[index];

    if (!slot.studentId && slot.range !== undefined) {
      return {
        index,
        kind: "range",
        value: slot.range,
      } as const;
    }
  }

  for (let index = 0; index < 4; index += 1) {
    const slot = team[index];

    if (!slot.studentId && slot.tank === true) {
      return {
        index,
        kind: "tank",
        value: true,
      } as const;
    }
  }

  return null;
}

function anchorField({ index, kind }: SearchAnchor) {
  const position = index + 1;

  if (kind === "student_id") {
    return `d${position}StudentId`;
  }

  return `d${position}${kind === "range" ? "Range" : "Tank"}`;
}

// The aggregates of a defense search, best first, through the narrowest index
// the search can use.
function rankedAggregates(
  ctx: QueryCtx,
  {
    seasonNumber,
    defenseTeamKey,
    defenseSpecialKey,
    similarityTraits,
    anchor,
  }: RankedAggregatesOptions,
): any {
  const aggregates = ctx.db.query("pvpStatsAggregate");

  if (defenseTeamKey) {
    return aggregates
      .withIndex("by_ranking", (q) =>
        q.eq("seasonNumber", seasonNumber).eq("defenseTeamKey", defenseTeamKey),
      )
      .order("desc");
  }

  if (defenseSpecialKey === undefined) {
    return rankedAggregatesAnySpecial(ctx, {
      seasonNumber,
      similarityTraits,
      anchor,
    });
  }

  if (similarityTraits) {
    return aggregates
      .withIndex("by_similarity_ranking", (q) =>
        q
          .eq("seasonNumber", seasonNumber)
          .eq("defenseSpecialTeamKey", defenseSpecialKey)
          .eq("d1Range", similarityTraits[0].range)
          .eq("d1Tank", similarityTraits[0].tank)
          .eq("d2Range", similarityTraits[1].range)
          .eq("d2Tank", similarityTraits[1].tank)
          .eq("d3Range", similarityTraits[2].range)
          .eq("d3Tank", similarityTraits[2].tank)
          .eq("d4Range", similarityTraits[3].range)
          .eq("d4Tank", similarityTraits[3].tank),
      )
      .order("desc");
  }

  if (anchor) {
    const indexName = `by_d${anchor.index + 1}_${anchor.kind}_ranking`;
    const fieldName = anchorField(anchor);

    // The index is picked at runtime, which the typed query builder can't follow.
    return (aggregates as any)
      .withIndex(indexName, (q: any) =>
        q
          .eq("seasonNumber", seasonNumber)
          .eq("defenseSpecialTeamKey", defenseSpecialKey)
          .eq(fieldName, anchor.value),
      )
      .order("desc");
  }

  return aggregates
    .withIndex("by_special_ranking", (q) =>
      q
        .eq("seasonNumber", seasonNumber)
        .eq("defenseSpecialTeamKey", defenseSpecialKey),
    )
    .order("desc");
}

function rankedAggregatesAnySpecial(
  ctx: QueryCtx,
  {
    seasonNumber,
    similarityTraits,
    anchor,
  }: Omit<RankedAggregatesOptions, "defenseTeamKey" | "defenseSpecialKey">,
): any {
  const aggregates = ctx.db.query("pvpStatsAggregate");

  if (similarityTraits) {
    return aggregates
      .withIndex("by_any_special_similarity_ranking", (q) =>
        q
          .eq("seasonNumber", seasonNumber)
          .eq("d1Range", similarityTraits[0].range)
          .eq("d1Tank", similarityTraits[0].tank)
          .eq("d2Range", similarityTraits[1].range)
          .eq("d2Tank", similarityTraits[1].tank)
          .eq("d3Range", similarityTraits[2].range)
          .eq("d3Tank", similarityTraits[2].tank)
          .eq("d4Range", similarityTraits[3].range)
          .eq("d4Tank", similarityTraits[3].tank),
      )
      .order("desc");
  }

  // Range and tank anchors match too many teams to be worth their own indexes,
  // so those searches scan the season's ranking.
  if (anchor?.kind === "student_id") {
    const indexName = `by_any_special_d${anchor.index + 1}_student_id_ranking`;

    // The index is picked at runtime, which the typed query builder can't follow.
    return (aggregates as any)
      .withIndex(indexName, (q: any) =>
        q
          .eq("seasonNumber", seasonNumber)
          .eq(anchorField(anchor), anchor.value),
      )
      .order("desc");
  }

  return aggregates
    .withIndex("by_season_ranking", (q) => q.eq("seasonNumber", seasonNumber))
    .order("desc");
}

function getTeamValidationError(team: Team, label = "Team") {
  if (team.length !== 6) {
    return `${label} must contain exactly six positions.`;
  }

  if (!hasStrikerStudent(team)) {
    return `${label} must contain at least one striker.`;
  }

  if (hasDuplicateStudentIds(team)) {
    return `${label} cannot contain duplicate students.`;
  }

  return null;
}

function isValidTeam(team: Team) {
  return getTeamValidationError(team) === null;
}

export function validatePvpTeam(team: Team, label = "Team") {
  const error = getTeamValidationError(team, label);

  if (error) {
    throw invalid(error);
  }
}

function confidenceScore(wins: number, total: number) {
  return wilsonInterval(wins, total).lower;
}

export function normalizeMatchForStats(
  match: Doc<"pvpMatchRecord">,
  seasonNumber?: number,
) {
  if (
    !match.includeInStatistics ||
    !seasonNumber ||
    !PVP_SEASONS.includes(seasonNumber as (typeof PVP_SEASONS)[number]) ||
    !isValidTeam(match.ownTeam) ||
    !isValidTeam(match.opponentTeam)
  ) {
    return null;
  }

  const attackTeam = canonicalPvpTeam(
    match.matchType === "attack" ? match.ownTeam : match.opponentTeam,
  );

  const defenseTeam = canonicalPvpTeam(
    match.matchType === "attack" ? match.opponentTeam : match.ownTeam,
  );

  const attackWon =
    match.matchType === "attack"
      ? match.result === "win"
      : match.result === "loss";

  return {
    seasonNumber: seasonNumber as PvpSeasonNumber,
    attackTeam: toStudentIdTeam(attackTeam),
    defenseTeam: toStudentIdTeam(defenseTeam),
    attackTeamKey: getTeamKey(attackTeam),
    defenseTeamKey: getTeamKey(defenseTeam),
    attackWon,
  };
}

async function upsertPending(
  ctx: MutationCtx,
  value: Omit<Doc<"pvpStatsPending">, "_id" | "_creationTime">,
) {
  const existing = await ctx.db
    .query("pvpStatsPending")
    .withIndex("by_matchId", (q) => q.eq("matchId", value.matchId))
    .unique();

  if (existing) {
    await ctx.db.patch(existing._id, value);
  } else {
    await ctx.db.insert("pvpStatsPending", value);
  }
}

export async function queueMatchStats(
  ctx: MutationCtx,
  match: Doc<"pvpMatchRecord">,
) {
  const season = await ctx.db.get(match.seasonId);

  await queueMatchStatsForSeason(ctx, match, season);
}

export async function queueMatchStatsForSeason(
  ctx: MutationCtx,
  match: Doc<"pvpMatchRecord">,
  season: Doc<"pvpSeason"> | null,
) {
  const normalized = normalizeMatchForStats(match, season?.seasonNumber);

  await upsertPending(ctx, {
    matchId: match._id,
    queuedAt: Date.now(),
    remove: normalized === null,
    ...normalized,
  });
}

export async function queueMatchRemoval(
  ctx: MutationCtx,
  matchId: Id<"pvpMatchRecord">,
) {
  await upsertPending(ctx, {
    matchId,
    queuedAt: Date.now(),
    remove: true,
  });
}

export async function queueSeasonRebuild(
  ctx: MutationCtx,
  seasonId: Id<"pvpSeason">,
) {
  const existing = await ctx.db
    .query("pvpStatsRebuild")
    .withIndex("by_seasonId", (q) => q.eq("seasonId", seasonId))
    .unique();

  if (existing) {
    await ctx.db.patch(existing._id, {
      cursor: undefined,
    });
  } else {
    await ctx.db.insert("pvpStatsRebuild", {
      seasonId,
    });
  }
}

function emptyStudentUsage(studentId: string): StudentUsage {
  return {
    studentId,
    attacks: 0,
    attackWins: 0,
    attackSlots: [
      0,
      0,
      0,
      0,
    ],
    defenses: 0,
    defenseWins: 0,
    defenseSlots: [
      0,
      0,
      0,
      0,
    ],
  };
}

function isCountedStudent(studentId: string | undefined): studentId is string {
  return !!studentId && studentId.length <= MAX_STUDENT_ID_LENGTH;
}

// Students dropped for the limit could otherwise go below 0
function addCounts(count: number, change: number) {
  return Math.max(0, count + change);
}

function addSlots(slots: number[], changes: number[]) {
  return slots.map((count, index) => addCounts(count, changes[index]));
}

function usedTeams({ attacks, defenses }: StudentUsage) {
  return attacks + defenses;
}

function countStudentUsage(
  changes: UsageChanges,
  { seasonNumber, attackTeam, defenseTeam, total, wins }: CountedBattles,
) {
  const season = changes.get(seasonNumber) ?? {
    battles: 0,
    attackWins: 0,
    students: new Map<string, StudentUsage>(),
  };

  function usageOf(studentId: string) {
    const usage =
      season.students.get(studentId) ?? emptyStudentUsage(studentId);

    season.students.set(studentId, usage);

    return usage;
  }

  season.battles += total;
  season.attackWins += wins;

  for (const [slot, { studentId }] of attackTeam.entries()) {
    if (!isCountedStudent(studentId)) {
      continue;
    }

    const usage = usageOf(studentId);

    usage.attacks += total;
    usage.attackWins += wins;

    if (slot < STRIKER_SLOTS) {
      usage.attackSlots[slot] += total;
    }
  }

  for (const [slot, { studentId }] of defenseTeam.entries()) {
    if (!isCountedStudent(studentId)) {
      continue;
    }

    const usage = usageOf(studentId);

    usage.defenses += total;
    usage.defenseWins += total - wins;

    if (slot < STRIKER_SLOTS) {
      usage.defenseSlots[slot] += total;
    }
  }

  changes.set(seasonNumber, season);
}

async function saveStudentUsage(ctx: MutationCtx, changes: UsageChanges) {
  for (const [seasonNumber, season] of changes) {
    const existing = await ctx.db
      .query("pvpStatsStudentUsage")
      .withIndex("by_seasonNumber", (q) => q.eq("seasonNumber", seasonNumber))
      .unique();

    const students = new Map(
      existing?.students.map((usage) => [
        usage.studentId,
        usage,
      ]),
    );

    for (const [studentId, change] of season.students) {
      const usage = students.get(studentId) ?? emptyStudentUsage(studentId);

      students.set(studentId, {
        studentId,
        attacks: addCounts(usage.attacks, change.attacks),
        attackWins: addCounts(usage.attackWins, change.attackWins),
        attackSlots: addSlots(usage.attackSlots, change.attackSlots),
        defenses: addCounts(usage.defenses, change.defenses),
        defenseWins: addCounts(usage.defenseWins, change.defenseWins),
        defenseSlots: addSlots(usage.defenseSlots, change.defenseSlots),
      });
    }

    const next = {
      seasonNumber,
      battles: (existing?.battles ?? 0) + season.battles,
      attackWins: (existing?.attackWins ?? 0) + season.attackWins,
      students: [
        ...students.values(),
      ]
        .filter((usage) => usedTeams(usage) > 0)
        .sort((a, b) => usedTeams(b) - usedTeams(a))
        .slice(0, MAX_COUNTED_STUDENTS),
    };

    if (existing) {
      await ctx.db.replace(existing._id, next);
    } else {
      await ctx.db.insert("pvpStatsStudentUsage", next);
    }
  }
}

async function removeContribution(
  ctx: MutationCtx,
  contribution: Doc<"pvpStatsContribution">,
  usageChanges: UsageChanges,
) {
  const aggregate = await ctx.db
    .query("pvpStatsAggregate")
    .withIndex("by_matchup", (q) =>
      q
        .eq("seasonNumber", contribution.seasonNumber)
        .eq("defenseTeamKey", contribution.defenseTeamKey)
        .eq("attackTeamKey", contribution.attackTeamKey),
    )
    .unique();

  if (aggregate) {
    const total = aggregate.total - 1;
    const wins = aggregate.wins - (contribution.attackWon ? 1 : 0);

    countStudentUsage(usageChanges, {
      seasonNumber: contribution.seasonNumber,
      attackTeam: getStoredTeam(aggregate, "attack"),
      defenseTeam: getStoredTeam(aggregate, "defense"),
      total: -1,
      wins: contribution.attackWon ? -1 : 0,
    });

    if (total <= 0) {
      await ctx.db.delete(aggregate._id);
    } else {
      await ctx.db.patch(aggregate._id, {
        total,
        wins,
        confidenceScore: confidenceScore(wins, total),
      });
    }
  }

  await adjustSummary(
    ctx,
    contribution.seasonNumber,
    -1,
    contribution.attackWon ? -1 : 0,
  );
}

async function adjustSummary(
  ctx: MutationCtx,
  seasonNumber: PvpSeasonNumber,
  totalMatchesDelta: number,
  clearsDelta: number,
) {
  const existing = await ctx.db
    .query("pvpStatsSummary")
    .withIndex("by_seasonNumber", (q) => q.eq("seasonNumber", seasonNumber))
    .unique();

  if (!existing && totalMatchesDelta < 0) {
    return;
  }

  if (!existing) {
    const summary = await getAggregateSummary(ctx, seasonNumber);

    if (summary.totalMatches > 0) {
      await ctx.db.insert("pvpStatsSummary", summary);
    }

    return;
  }

  const totalMatches = existing.totalMatches + totalMatchesDelta;
  const clears = existing.clears + clearsDelta;

  if (totalMatches <= 0) {
    await ctx.db.delete(existing._id);

    return;
  }

  await ctx.db.patch(existing._id, {
    totalMatches,
    clears,
  });
}

async function getAggregateSummary(
  ctx: QueryCtx,
  seasonNumber: PvpSeasonNumber,
) {
  const aggregates = await ctx.db
    .query("pvpStatsAggregate")
    .withIndex("by_seasonNumber", (q) => q.eq("seasonNumber", seasonNumber))
    .collect();

  return {
    seasonNumber,
    totalMatches: aggregates.reduce(
      (total, aggregate) => total + aggregate.total,
      0,
    ),
    clears: aggregates.reduce((total, aggregate) => total + aggregate.wins, 0),
  };
}

async function addContribution(
  ctx: MutationCtx,
  value: any,
  metadata: Map<string, StudentMetadata>,
  usageChanges: UsageChanges,
) {
  const aggregate = await ctx.db
    .query("pvpStatsAggregate")
    .withIndex("by_matchup", (q) =>
      q
        .eq("seasonNumber", value.seasonNumber)
        .eq("defenseTeamKey", value.defenseTeamKey)
        .eq("attackTeamKey", value.attackTeamKey),
    )
    .unique();

  const total = (aggregate?.total ?? 0) + 1;
  const wins = (aggregate?.wins ?? 0) + (value.attackWon ? 1 : 0);

  const traits = getAggregateTraits(
    value.attackTeam,
    value.defenseTeam,
    metadata,
  );

  if (aggregate) {
    await ctx.db.patch(aggregate._id, {
      total,
      wins,
      confidenceScore: confidenceScore(wins, total),
      ...traits,
    });
  } else {
    await ctx.db.insert("pvpStatsAggregate", {
      seasonNumber: value.seasonNumber,
      attackTeamKey: value.attackTeamKey,
      defenseTeamKey: value.defenseTeamKey,
      ...traits,
      total,
      wins,
      confidenceScore: confidenceScore(wins, total),
    });
  }

  countStudentUsage(usageChanges, {
    seasonNumber: value.seasonNumber,
    attackTeam: value.attackTeam,
    defenseTeam: value.defenseTeam,
    total: 1,
    wins: value.attackWon ? 1 : 0,
  });

  await adjustSummary(ctx, value.seasonNumber, 1, value.attackWon ? 1 : 0);
}

// Not checked when a match is saved, since Convex's list can miss new students
function hasOnlyKnownStudents(
  team: Team,
  knownStudentIds: ProcessPendingOptions["knownStudentIds"],
) {
  return team.every(
    ({ studentId }) =>
      !studentId ||
      (isCountedStudent(studentId) &&
        (!knownStudentIds || knownStudentIds.has(studentId))),
  );
}

// The normalized fields are set on every pending entry that isn't a removal.
async function processPending(
  ctx: MutationCtx,
  pending: any,
  { metadata, knownStudentIds, usageChanges }: ProcessPendingOptions,
) {
  const contribution = await ctx.db
    .query("pvpStatsContribution")
    .withIndex("by_matchId", (q) => q.eq("matchId", pending.matchId))
    .unique();

  if (contribution) {
    await removeContribution(ctx, contribution, usageChanges);
    await ctx.db.delete(contribution._id);
  }

  const isCounted =
    !pending.remove &&
    hasOnlyKnownStudents(pending.attackTeam, knownStudentIds) &&
    hasOnlyKnownStudents(pending.defenseTeam, knownStudentIds);

  if (isCounted) {
    const attackTeam = canonicalPvpTeam(pending.attackTeam);
    const defenseTeam = canonicalPvpTeam(pending.defenseTeam);

    const value = {
      ...pending,
      attackTeam,
      defenseTeam,
      attackTeamKey: getTeamKey(attackTeam),
      defenseTeamKey: getTeamKey(defenseTeam),
    };

    await addContribution(ctx, value, metadata, usageChanges);

    const match = await ctx.db.get(pending.matchId as Id<"pvpMatchRecord">);

    await ctx.db.insert("pvpStatsContribution", {
      matchId: pending.matchId,
      seasonNumber: pending.seasonNumber,
      attackTeamKey: value.attackTeamKey,
      defenseTeamKey: value.defenseTeamKey,
      attackWon: pending.attackWon,
      videoUrl: getPvpVideoUrl(match?.videoUrl),
    });
  }

  await ctx.db.delete(pending._id);
}

async function processRebuild(
  ctx: MutationCtx,
  rebuild: Doc<"pvpStatsRebuild">,
) {
  const season = await ctx.db.get(rebuild.seasonId);

  if (!season?.seasonNumber) {
    await ctx.db.delete(rebuild._id);

    return false;
  }

  const page = await ctx.db
    .query("pvpMatchRecord")
    .withIndex("by_seasonId", (q) => q.eq("seasonId", rebuild.seasonId))
    .paginate({
      numItems: BATCH_SIZE,
      cursor: rebuild.cursor ?? null,
    });

  for (const match of page.page) {
    await queueMatchStatsForSeason(ctx, match, season);
  }

  if (page.isDone) {
    await ctx.db.delete(rebuild._id);

    return false;
  }

  await ctx.db.patch(rebuild._id, {
    cursor: page.continueCursor,
  });

  return true;
}

async function getRefreshDoc(
  ctx: QueryCtx,
): Promise<Doc<"pvpStatsRefresh"> | null> {
  return await ctx.db
    .query("pvpStatsRefresh")
    .withIndex("by_key", (q) => q.eq("key", "global"))
    .unique();
}

async function getStatusDoc(
  ctx: QueryCtx,
): Promise<Doc<"pvpStatsStatus"> | null> {
  return await ctx.db
    .query("pvpStatsStatus")
    .withIndex("by_key", (q) => q.eq("key", "global"))
    .unique();
}

async function patchStatus(
  ctx: MutationCtx,
  value: Partial<Omit<Doc<"pvpStatsStatus">, "_id" | "_creationTime" | "key">>,
) {
  const status = await getStatusDoc(ctx);

  const next = {
    ...value,
    refreshRunId: undefined,
    refreshHeartbeatAt: undefined,
    refreshPhase: undefined,
    rankingCursor: undefined,
  };

  if (status) {
    await ctx.db.patch(status._id, next);
  } else {
    await ctx.db.insert("pvpStatsStatus", {
      key: "global" as const,
      isUpdating: false,
      ...next,
    });
  }
}

function sameTraits(aggregate: any, traits: Record<string, unknown>) {
  return Object.entries(traits).every(
    ([field, value]) => aggregate[field] === value,
  );
}

async function fetchStudents(): Promise<FetchedStudents | null> {
  const source =
    process.env.PVP_STUDENT_DATA_URL ?? "https://ba.joexyz.online/api/students";

  try {
    const response = await fetch(source);

    if (!response.ok) {
      throw new Error(`Student metadata request failed: ${response.status}`);
    }

    const value = await response.json();

    if (!Array.isArray(value)) {
      throw new Error("Invalid student metadata payload");
    }

    if (!hasValidStudentMetadataRecords(value)) {
      throw new Error("Invalid student metadata record");
    }

    if (hasDuplicateStudentApiRecordIds(value)) {
      throw new Error("Duplicate student metadata record");
    }

    return {
      studentIds: value.map((student) => student.id),
      metadata: value.flatMap((student) =>
        student.range > 0
          ? [
              {
                studentId: student.id,
                range: student.range,
                isTank:
                  student.combatRole === "Tanker" ||
                  student.combatRole === "Tank",
              },
            ]
          : [],
      ),
    };
  } catch (error) {
    console.error("[pvpStats] student metadata refresh failed", error);
    return null;
  }
}

export const start = internalMutation({
  args: {},
  handler: async (ctx) => {
    if (process.env.PVP_STATS_REFRESH_DISABLED === "true") {
      console.info("[pvpStats] refresh disabled on this deployment");
      return;
    }

    const now = Date.now();
    console.info("[pvpStats] refresh started", now);

    const refresh = await getRefreshDoc(ctx);

    if (
      refresh?.refreshPhase &&
      refresh.refreshRunId &&
      now - (refresh.refreshHeartbeatAt ?? 0) < STALE_REFRESH_MS
    ) {
      return;
    }

    const previousRunAt = Number.parseInt(refresh?.refreshRunId ?? "0", 10);

    const refreshRunId = String(Math.max(now, previousRunAt + 1)).padStart(
      16,
      "0",
    );

    const value = {
      refreshRunId,
      refreshHeartbeatAt: now,
      refreshPhase: "stats" as const,
      rankingCursor: undefined,
    };

    if (refresh) {
      await ctx.db.patch(refresh._id, value);
    } else {
      await ctx.db.insert("pvpStatsRefresh", {
        key: "global" as const,
        ...value,
      });
    }

    await ctx.scheduler.runAfter(0, internal.pvpStats.processStats, {
      refreshRunId,
    });
  },
});

export const prepareRun = internalMutation({
  args: {
    refreshRunId: v.string(),
    students: v.union(v.array(studentMetadataValidator), v.null()),
    studentIds: v.optional(v.array(v.string())),
  },
  handler: async (ctx, { refreshRunId, students, studentIds }) => {
    const refresh = await getRefreshDoc(ctx);

    if (
      !refresh ||
      refresh.refreshRunId !== refreshRunId ||
      refresh.refreshPhase !== "stats"
    ) {
      return false;
    }

    const now = Date.now();
    const status = await getStatusDoc(ctx);

    const sorted = students
      ? [
          ...students,
        ].sort((a, b) => a.studentId.localeCompare(b.studentId))
      : null;

    const metadataChanged =
      sorted !== null &&
      JSON.stringify(sorted) !== JSON.stringify(refresh.students ?? null);

    const hasMetadata = (sorted ?? refresh.students ?? []).length > 0;

    const needsTraits =
      hasMetadata && (metadataChanged || status?.traitsReady !== true);

    const hasPending = (await ctx.db.query("pvpStatsPending").first()) !== null;
    const hasRebuild = (await ctx.db.query("pvpStatsRebuild").first()) !== null;

    const rankingsDirty =
      refresh.rankingsDirty === true ||
      hasPending ||
      hasRebuild ||
      !status?.rankingsSnapshot ||
      !status.studentUsageReady;

    if (!needsTraits && !rankingsDirty) {
      console.info("[pvpStats] nothing changed since the last refresh");

      await ctx.db.patch(refresh._id, {
        refreshPhase: undefined,
        refreshHeartbeatAt: now,
      });

      await patchStatus(ctx, {
        isUpdating: false,
        lastCompletedAt: now,
        nextExpectedAt: now + PVP_STATS_REFRESH_INTERVAL_MS,
      });

      return false;
    }

    await ctx.db.patch(refresh._id, {
      refreshHeartbeatAt: now,
      rankingsDirty,
      studentIds,
      ...(metadataChanged
        ? {
            students: sorted ?? undefined,
            studentsUpdatedAt: now,
          }
        : {}),
    });

    await patchStatus(ctx, {
      isUpdating: true,
      nextExpectedAt: now + PVP_STATS_REFRESH_INTERVAL_MS,
      ...(needsTraits
        ? {
            traitsReady: false,
          }
        : {}),
    });

    return true;
  },
});

export const processStatsBatch = internalMutation({
  args: {
    refreshRunId: v.optional(v.string()),
    aggregateCursor: v.optional(v.string()),
  },
  handler: async (ctx, { aggregateCursor, refreshRunId }) => {
    const refresh = await getRefreshDoc(ctx);

    if (
      !refresh ||
      !refreshRunId ||
      refresh.refreshRunId !== refreshRunId ||
      refresh.refreshPhase !== "stats"
    ) {
      return {
        hasMore: false,
        aggregateCursor: undefined,
      };
    }

    await ctx.db.patch(refresh._id, {
      refreshHeartbeatAt: Date.now(),
    });

    const students = refresh.students ?? [];

    const metadata = new Map(
      students.map((student) => [
        student.studentId,
        student,
      ]),
    );

    const status = await getStatusDoc(ctx);

    if (students.length > 0 && status?.traitsReady !== true) {
      const page = await ctx.db.query("pvpStatsAggregate").paginate({
        numItems: BATCH_SIZE,
        cursor: aggregateCursor ?? null,
      });

      for (const aggregate of page.page) {
        const traits = getAggregateTraits(
          getStoredTeam(aggregate, "attack"),
          getStoredTeam(aggregate, "defense"),
          metadata,
        );

        if (!sameTraits(aggregate, traits)) {
          await ctx.db.patch(aggregate._id, traits);
        }
      }

      if (page.isDone) {
        await patchStatus(ctx, {
          traitsReady: true,
          traitsUpdatedAt: Date.now(),
        });
      }

      // Convex allows only one paginated query per mutation. Even the final
      // trait page must defer season rebuild pagination to the next batch.
      return {
        hasMore: true,
        aggregateCursor: page.isDone ? undefined : page.continueCursor,
      };
    }

    const rebuild = await ctx.db.query("pvpStatsRebuild").first();
    let rebuildHasMore = false;

    if (rebuild) {
      rebuildHasMore = await processRebuild(ctx, rebuild);
    }

    const pending = await ctx.db
      .query("pvpStatsPending")
      .withIndex("by_queuedAt")
      .order("asc")
      .take(BATCH_SIZE);

    const knownStudentIds = refresh.studentIds
      ? new Set(refresh.studentIds)
      : null;

    const usageChanges: UsageChanges = new Map();

    for (const item of pending) {
      await processPending(ctx, item, {
        metadata,
        knownStudentIds,
        usageChanges,
      });
    }

    // Until then, the rankings pass counts every aggregate, these included.
    if (status?.studentUsageReady) {
      await saveStudentUsage(ctx, usageChanges);
    }

    console.info("[pvpStats] batch processed", pending.length);

    const anotherRebuild = await ctx.db.query("pvpStatsRebuild").first();

    const hasMore =
      pending.length === BATCH_SIZE ||
      rebuildHasMore ||
      Boolean(anotherRebuild);

    if (hasMore) {
      console.info("[pvpStats] batch has more work", {
        processed: pending.length,
        pendingBacklogAtLeast: pending.length === BATCH_SIZE ? BATCH_SIZE : 0,
        rebuildHasMore,
        anotherRebuild: Boolean(anotherRebuild),
      });

      return {
        hasMore: true,
        aggregateCursor: undefined,
      };
    }

    if (!refresh.rankingsDirty && status?.rankingsSnapshot) {
      const now = Date.now();

      await ctx.db.patch(refresh._id, {
        refreshPhase: undefined,
        refreshHeartbeatAt: now,
      });

      await patchStatus(ctx, {
        isUpdating: false,
        lastCompletedAt: now,
      });

      return {
        hasMore: false,
        aggregateCursor: undefined,
      };
    }

    await ctx.db.patch(refresh._id, {
      refreshPhase: "rankings",
      rankingCursor: undefined,
    });

    await ctx.scheduler.runAfter(0, internal.pvpStats.processRankingBatch, {
      refreshRunId,
    });

    return {
      hasMore: false,
      aggregateCursor: undefined,
    };
  },
});

export const processStats = internalAction({
  args: {
    refreshRunId: v.optional(v.string()),
    aggregateCursor: v.optional(v.string()),
    prepared: v.optional(v.boolean()),
    // Legacy
    students: v.optional(v.array(studentMetadataValidator)),
  },
  handler: async (ctx, { aggregateCursor, refreshRunId, prepared }) => {
    if (!refreshRunId) {
      return;
    }

    if (!prepared) {
      const fetched = await fetchStudents();

      const proceed = await ctx.runMutation(internal.pvpStats.prepareRun, {
        refreshRunId,
        students: fetched?.metadata ?? null,
        studentIds: fetched?.studentIds,
      });

      if (!proceed) {
        return;
      }
    }

    const result = await ctx.runMutation(internal.pvpStats.processStatsBatch, {
      aggregateCursor,
      refreshRunId,
    });

    if (result.hasMore) {
      await ctx.scheduler.runAfter(0, internal.pvpStats.processStats, {
        aggregateCursor: result.aggregateCursor,
        refreshRunId,
        prepared: true,
      });
    }
  },
});

export const search = query({
  args: {
    seasonNumber: pvpSeasonNumber,
    defenseTeam: v.array(searchSlotValidator),
    excludedStudentIds: v.array(v.string()),
    matchMode: v.optional(searchModeValidator),
    excludeDefenseTeam: v.optional(v.array(searchSlotValidator)),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (
    ctx,
    {
      seasonNumber,
      defenseTeam,
      excludedStudentIds,
      matchMode = "primary",
      excludeDefenseTeam,
      paginationOpts,
    },
  ) => {
    if (!validSearchTeam(defenseTeam)) {
      throw invalid(
        "A defense search must contain six valid slots and at least one striker criterion.",
      );
    }

    if (excludeDefenseTeam && hasMisplacedAny(excludeDefenseTeam)) {
      throw invalid(
        "`any` is only allowed on special slots without a student.",
      );
    }

    const excluded = [
      ...new Set(excludedStudentIds.filter(Boolean)),
    ];

    const similarMetadataComplete = hasCompleteSimilarityMetadata(defenseTeam);

    const concreteTeam = defenseTeam.map((slot) =>
      slot.studentId !== undefined
        ? {
            studentId: slot.studentId,
          }
        : {},
    );

    const exact = matchMode === "primary" && isExactDefenseSearch(defenseTeam);
    const similarityIndexable = isSimilarityIndexableSearch(defenseTeam);

    const defenseTeamKey = exact ? getPvpTeamKey(concreteTeam) : undefined;

    const defenseSpecialKey = hasAnySpecial(defenseTeam)
      ? undefined
      : getSpecialTeamKey(concreteTeam);

    const anchor = getSearchAnchor(defenseTeam);

    const similarityTraits = defenseTeam.slice(0, 4).map((slot) => ({
      range: slot.studentId ? (slot.range ?? 0) : 0,
      tank: slot.studentId ? slot.tank === true : false,
    }));

    const aggregates = rankedAggregates(ctx, {
      seasonNumber,
      defenseTeamKey,
      defenseSpecialKey,
      similarityTraits:
        matchMode === "similar" && similarityIndexable
          ? similarityTraits
          : undefined,
      anchor,
    });

    // Exclusions can reject most of an indexed range. Bound the scan even
    // for exact searches so filtering cannot exceed transaction read limits.
    const rowsReadLimit = Math.min(
      paginationOpts.maximumRowsRead ?? MAX_SEARCH_ROWS_READ,
      MAX_SEARCH_ROWS_READ,
    );

    // Filter before pagination so page size counts matching defenses, rather
    // than candidates that the client would have to discard and page past.
    const matching = aggregates.filter((q: any) =>
      q.and(
        exact
          ? q.eq(q.field("defenseTeamKey"), defenseTeamKey)
          : q.and(
              q.eq(matchMode !== "similar" || similarMetadataComplete, true),
              getSearchTeamFilter(q, defenseTeam, matchMode === "similar"),
            ),
        matchMode === "similar" && excludeDefenseTeam
          ? q.not(getSearchTeamFilter(q, excludeDefenseTeam))
          : q.eq(true, true),
        ...excluded.flatMap((studentId) =>
          ATTACK_STUDENT_FIELDS.map((field) =>
            q.neq(q.field(field), studentId),
          ),
        ),
      ),
    );

    const page = await matching.paginate({
      ...paginationOpts,
      maximumRowsRead: rowsReadLimit,
    });

    return {
      ...page,
      page: page.page.map((item: Doc<"pvpStatsAggregate">) => ({
        attackTeam: getStoredTeam(item, "attack"),
        defenseTeam: getStoredTeam(item, "defense"),
        matchupId: `${item.defenseTeamKey}:${item.attackTeamKey}`,
        wins: item.wins,
        losses: item.total - item.wins,
        total: item.total,
        successRate: item.wins / item.total,
        confidenceScore: item.confidenceScore,
      })),
    };
  },
});

export const getMatchVideos = query({
  args: {
    seasonNumber: pvpSeasonNumber,
    attackTeam: pvpStatsTeam,
    defenseTeam: pvpStatsTeam,
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(v.string()),
  handler: async (
    ctx,
    { seasonNumber, attackTeam, defenseTeam, paginationOpts },
  ) => {
    validatePvpTeam(attackTeam);
    validatePvpTeam(defenseTeam);

    const attackTeamKey = getPvpTeamKey(attackTeam);
    const defenseTeamKey = getPvpTeamKey(defenseTeam);

    const page = await ctx.db
      .query("pvpStatsContribution")
      .withIndex("by_matchup_videoUrl", (q) =>
        q
          .eq("seasonNumber", seasonNumber)
          .eq("defenseTeamKey", defenseTeamKey)
          .eq("attackTeamKey", attackTeamKey)
          .gt("videoUrl", undefined),
      )
      .paginate({
        ...paginationOpts,
        numItems: Math.min(paginationOpts.numItems, 20),
        maximumRowsRead: Math.min(paginationOpts.maximumRowsRead ?? 30, 30),
      });

    const videos = await Promise.all(
      page.page.map(async (contribution) => {
        const match = await ctx.db.get(contribution.matchId);

        if (!match?.includeInStatistics) {
          return null;
        }

        const season = await ctx.db.get(match.seasonId);
        const normalized = normalizeMatchForStats(match, season?.seasonNumber);

        if (
          !normalized ||
          normalized.seasonNumber !== seasonNumber ||
          normalized.attackTeamKey !== attackTeamKey ||
          normalized.defenseTeamKey !== defenseTeamKey
        ) {
          return null;
        }

        return getPvpVideoUrl(match.videoUrl) ?? null;
      }),
    );

    return {
      ...page,
      page: videos.filter((url): url is string => url !== null),
    };
  },
});

export const getStatus = query({
  args: {},
  handler: async (ctx) => {
    const status = await getStatusDoc(ctx);

    return {
      lastCompletedAt: status?.lastCompletedAt,
      nextExpectedAt: status?.nextExpectedAt,
      isUpdating: status?.isUpdating ?? false,
      traitsReady: status ? status.traitsReady : true,
    };
  },
});

export const getSummary = query({
  args: {
    seasonNumber: pvpSeasonNumber,
  },
  handler: async (ctx, { seasonNumber }) => {
    const summary = await ctx.db
      .query("pvpStatsSummary")
      .withIndex("by_seasonNumber", (q) => q.eq("seasonNumber", seasonNumber))
      .unique();

    return summary ?? (await getAggregateSummary(ctx, seasonNumber));
  },
});

// Aggregates don't change while the rankings are built, so one pass over them
// counts everything once.
async function countPageStudentUsage(
  ctx: MutationCtx,
  aggregates: Doc<"pvpStatsAggregate">[],
  isFirstPage: boolean,
) {
  if (isFirstPage) {
    const unfinished = await ctx.db.query("pvpStatsStudentUsage").collect();

    for (const usage of unfinished) {
      await ctx.db.delete(usage._id);
    }
  }

  const changes: UsageChanges = new Map();

  for (const aggregate of aggregates) {
    countStudentUsage(changes, {
      seasonNumber: aggregate.seasonNumber,
      attackTeam: getStoredTeam(aggregate, "attack"),
      defenseTeam: getStoredTeam(aggregate, "defense"),
      total: aggregate.total,
      wins: aggregate.wins,
    });
  }

  await saveStudentUsage(ctx, changes);
}

export const getStudentUsage = query({
  args: {
    seasonNumber: pvpSeasonNumber,
  },
  handler: async (ctx, { seasonNumber }) => {
    const status = await getStatusDoc(ctx);

    if (!status?.studentUsageReady) {
      return null;
    }

    const usage = await ctx.db
      .query("pvpStatsStudentUsage")
      .withIndex("by_seasonNumber", (q) => q.eq("seasonNumber", seasonNumber))
      .unique();

    return {
      battles: usage?.battles ?? 0,
      attackWins: usage?.attackWins ?? 0,
      students: usage?.students ?? [],
    };
  },
});

function toStudentIds(team: Team) {
  return team.map(({ studentId }) => studentId ?? null);
}

// Don't subscribe to it: it can read a few MB, and would again with every batch
// of a refresh.
export const getHiddenTeams = query({
  args: {
    seasonNumber: pvpSeasonNumber,
    frontStudentId: v.string(),
    specialStudentIds: v.array(v.string()),
  },
  handler: async (ctx, { seasonNumber, frontStudentId, specialStudentIds }) => {
    if (specialStudentIds.length > 2) {
      throw invalid("A team has at most 2 Special students");
    }

    const visibleTeam = [
      frontStudentId,
      undefined,
      undefined,
      undefined,
      specialStudentIds[0],
      specialStudentIds[1],
    ].map((studentId) => ({
      studentId,
    }));

    const aggregates = await ctx.db
      .query("pvpStatsAggregate")
      .withIndex("by_d1_student_id_ranking", (q) =>
        q
          .eq("seasonNumber", seasonNumber)
          .eq("defenseSpecialTeamKey", getSpecialTeamKey(visibleTeam))
          .eq("d1StudentId", frontStudentId),
      )
      .order("desc")
      .take(MAX_HIDDEN_TEAMS_ROWS_READ);

    const report = getHiddenTeamsReport(
      aggregates.map((aggregate) => ({
        attackTeam: toStudentIds(getStoredTeam(aggregate, "attack")),
        defenseTeam: toStudentIds(getStoredTeam(aggregate, "defense")),
        record: {
          wins: aggregate.wins,
          losses: aggregate.total - aggregate.wins,
        },
      })),
    );

    return {
      ...report,
      truncated: aggregates.length === MAX_HIDDEN_TEAMS_ROWS_READ,
      defenses: report.defenses.slice(0, LISTED_HIDDEN_TEAMS),
      attacks: report.attacks.slice(0, LISTED_HIDDEN_TEAMS),
      hiddenStudents: report.hiddenStudents.slice(0, LISTED_HIDDEN_STUDENTS),
    };
  },
});

export const processRankingBatch = internalMutation({
  args: {
    refreshRunId: v.string(),
    cursor: v.optional(v.string()),
  },
  handler: async (ctx, { refreshRunId, cursor }) => {
    const refresh = await getRefreshDoc(ctx);

    if (
      !refresh ||
      refresh.refreshRunId !== refreshRunId ||
      refresh.refreshPhase !== "rankings" ||
      refresh.rankingCursor !== cursor
    ) {
      return;
    }

    const page = await ctx.db.query("pvpStatsAggregate").paginate({
      numItems: RANKING_BATCH_SIZE,
      cursor: cursor ?? null,
    });

    const status = await getStatusDoc(ctx);
    const isFirstPage = cursor === undefined;

    // A pass that was already past its first page can't count everything.
    const countsStudentUsage =
      !status?.studentUsageReady &&
      (isFirstPage || refresh.studentUsageRunId === refreshRunId);

    if (countsStudentUsage) {
      await countPageStudentUsage(ctx, page.page, isFirstPage);
    }

    const totals = new Map<string, FormationTotals>();

    for (const aggregate of page.page) {
      for (const role of [
        "attack",
        "defense",
      ] as const) {
        const identity = rankingIdentity(getStoredTeam(aggregate, role));
        const key = `${aggregate.seasonNumber}:${role}:${identity.formationKey}`;

        const wins =
          role === "attack" ? aggregate.wins : aggregate.total - aggregate.wins;

        const previous = totals.get(key);

        totals.set(key, {
          ...identity,
          seasonNumber: aggregate.seasonNumber,
          role,
          wins: (previous?.wins ?? 0) + wins,
          total: (previous?.total ?? 0) + aggregate.total,
        });
      }
    }

    for (const value of totals.values()) {
      const existing = await ctx.db
        .query("pvpStatsFormation")
        .withIndex("by_identity", (q) =>
          q
            .eq("snapshot", refreshRunId)
            .eq("seasonNumber", value.seasonNumber)
            .eq("role", value.role)
            .eq("formationKey", value.formationKey),
        )
        .unique();

      const wins = (existing?.wins ?? 0) + value.wins;
      const total = (existing?.total ?? 0) + value.total;
      const interval = wilsonInterval(wins, total);

      const next = {
        ...value,
        snapshot: refreshRunId,
        wins,
        total,
        s1StudentId: value.team[0]?.studentId,
        s2StudentId: value.team[1]?.studentId,
        s3StudentId: value.team[2]?.studentId,
        s4StudentId: value.team[3]?.studentId,
        s5StudentId: value.team[4]?.studentId,
        s6StudentId: value.team[5]?.studentId,
        successRate: total > 0 ? wins / total : 0,
        confidenceScore: interval.lower,
        confidenceUpper: interval.upper,
      };

      if (existing) {
        await ctx.db.patch(existing._id, next);
      } else {
        await ctx.db.insert("pvpStatsFormation", next);
      }
    }

    if (!page.isDone) {
      await ctx.db.patch(refresh._id, {
        rankingCursor: page.continueCursor,
        refreshHeartbeatAt: Date.now(),
        ...(countsStudentUsage
          ? {
              studentUsageRunId: refreshRunId,
            }
          : {}),
      });

      await ctx.scheduler.runAfter(0, internal.pvpStats.processRankingBatch, {
        refreshRunId,
        cursor: page.continueCursor,
      });

      return;
    }

    const now = Date.now();

    await ctx.db.patch(refresh._id, {
      rankingCursor: undefined,
      refreshPhase: undefined,
      rankingsDirty: false,
      studentUsageRunId: undefined,
      refreshHeartbeatAt: now,
    });

    await patchStatus(ctx, {
      rankingsSnapshot: refreshRunId,
      studentUsageReady: status?.studentUsageReady || countsStudentUsage,
      isUpdating: false,
      lastCompletedAt: now,
    });

    await ctx.scheduler.runAfter(
      0,
      internal.pvpStats.cleanupRankingSnapshots,
      {},
    );
  },
});

export const cleanupRankingSnapshots = internalMutation({
  args: {},
  handler: async (ctx) => {
    const status = await getStatusDoc(ctx);
    const refresh = await getRefreshDoc(ctx);

    const publishedSnapshot = status?.rankingsSnapshot;

    if (!publishedSnapshot) {
      return;
    }

    const oldest = await ctx.db
      .query("pvpStatsFormation")
      .withIndex("by_snapshot", (q) => q.lt("snapshot", publishedSnapshot))
      .first();

    if (!oldest || oldest.snapshot === refresh?.refreshRunId) {
      return;
    }

    const rows = await ctx.db
      .query("pvpStatsFormation")
      .withIndex("by_snapshot", (q) => q.eq("snapshot", oldest.snapshot))
      .take(100);

    for (const row of rows) {
      await ctx.db.delete(row._id);
    }

    await ctx.scheduler.runAfter(
      0,
      internal.pvpStats.cleanupRankingSnapshots,
      {},
    );
  },
});

export const getRankingsSnapshot = query({
  args: {},
  returns: v.union(v.string(), v.null()),
  handler: async (ctx) => {
    const status = await ctx.db
      .query("pvpStatsStatus")
      .withIndex("by_key", (q) => q.eq("key", "global"))
      .unique();

    return status?.rankingsSnapshot ?? null;
  },
});

export const listEffectiveTeams = query({
  args: {
    snapshot: v.string(),
    seasonNumber: pvpSeasonNumber,
    role: pvpMatchType,
    excludedStudentIds: v.array(v.string()),
    minimumBattles: v.number(),
    sort: v.union(
      v.literal("confidence"),
      v.literal("winRateDesc"),
      v.literal("winRateAsc"),
      v.literal("battles"),
    ),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    if (!Number.isSafeInteger(args.minimumBattles) || args.minimumBattles < 1) {
      throw invalid("Minimum battles must be a positive integer.");
    }

    const status = await ctx.db
      .query("pvpStatsStatus")
      .withIndex("by_key", (q) => q.eq("key", "global"))
      .unique();

    if (args.snapshot !== status?.rankingsSnapshot) {
      return {
        page: [],
        isDone: true,
        continueCursor: "",
      };
    }

    const excluded = [
      ...new Set(args.excludedStudentIds.filter(Boolean)),
    ];

    const page = await ctx.db
      .query("pvpStatsFormation")
      .withIndex(RANKING_INDEX_BY_SORT[args.sort], (q) =>
        q
          .eq("snapshot", args.snapshot)
          .eq("seasonNumber", args.seasonNumber)
          .eq("role", args.role),
      )
      .order(args.sort === "winRateAsc" ? "asc" : "desc")
      .filter((q) =>
        q.and(
          q.gte(q.field("total"), args.minimumBattles),
          ...excluded.map((id) =>
            q.not(
              q.or(
                ...FORMATION_STUDENT_FIELDS.map((field) =>
                  q.eq(q.field(field), id),
                ),
              ),
            ),
          ),
        ),
      )
      .paginate({
        ...args.paginationOpts,
        numItems: Math.min(args.paginationOpts.numItems, 20),
        maximumRowsRead: Math.min(
          args.paginationOpts.maximumRowsRead ?? MAX_SEARCH_ROWS_READ,
          MAX_SEARCH_ROWS_READ,
        ),
      });

    return {
      ...page,
      page: page.page.map((team) => ({
        formationKey: team.formationKey,
        team: team.team,
        wins: team.wins,
        losses: team.total - team.wins,
        total: team.total,
        successRate: team.successRate,
        confidenceScore: team.confidenceScore,
        confidenceUpper: team.confidenceUpper,
      })),
    };
  },
});
