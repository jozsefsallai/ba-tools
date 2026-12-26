import {
  BUILD_LIMITS,
  type RosterItem,
  searchRosterItems,
} from "@/app/[locale]/rosters/_lib/roster-items";
import type { NumericField } from "@/lib/roster-scan/types";
import type { StarLevel, UELevel } from "@/lib/types";

export const ROSTER_SORT_OPTIONS = [
  "default",
  "nameAsc",
  "nameDesc",
  "levelAsc",
  "levelDesc",
  "relationshipRankAsc",
  "relationshipRankDesc",
  "atkTalentAsc",
  "atkTalentDesc",
  "hpTalentAsc",
  "hpTalentDesc",
  "healTalentAsc",
  "healTalentDesc",
] as const;

const FILTER_FIELDS = {
  minLevel: "level",
  maxLevel: "level",
  minRelationshipRank: "relationshipRank",
  minAttackTalent: "attackLevel",
  minHPTalent: "hpLevel",
  minHealingTalent: "healLevel",
  minGear1Tier: "equipmentSlot1",
  minGear2Tier: "equipmentSlot2",
  minGear3Tier: "equipmentSlot3",
  minBondGearTier: "equipmentSlot4",
} as const satisfies Record<string, NumericField>;

export const NUMBER_FILTERS = (
  Object.entries(FILTER_FIELDS) as [
    NumberFilter,
    NumericField,
  ][]
).map(([filter, field]) => ({
  filter,
  field,
  max: BUILD_LIMITS[field].max,
}));

const MINIMUMS = NUMBER_FILTERS.filter(({ filter }) => filter !== "maxLevel");

const SORT_COMPARATORS: Record<
  Exclude<RosterSortOption, "default">,
  (a: RosterItem, b: RosterItem) => number
> = {
  nameAsc: (a, b) => a.student.name.localeCompare(b.student.name),
  nameDesc: (a, b) => b.student.name.localeCompare(a.student.name),
  levelAsc: (a, b) => a.level - b.level,
  levelDesc: (a, b) => b.level - a.level,
  relationshipRankAsc: (a, b) => a.relationshipRank - b.relationshipRank,
  relationshipRankDesc: (a, b) => b.relationshipRank - a.relationshipRank,
  atkTalentAsc: (a, b) => a.attackLevel - b.attackLevel,
  atkTalentDesc: (a, b) => b.attackLevel - a.attackLevel,
  hpTalentAsc: (a, b) => a.hpLevel - b.hpLevel,
  hpTalentDesc: (a, b) => b.hpLevel - a.hpLevel,
  healTalentAsc: (a, b) => a.healLevel - b.healLevel,
  healTalentDesc: (a, b) => b.healLevel - a.healLevel,
};

type NumberFilter = keyof typeof FILTER_FIELDS;

export type RosterFilters = Partial<Record<NumberFilter, number>> & {
  minStarLevel?: StarLevel;
  minUELevel?: UELevel;
};

export type RosterSortOption = (typeof ROSTER_SORT_OPTIONS)[number];

type RosterListOptions = {
  search: string;
  filters: RosterFilters;
  sort: RosterSortOption;
};

export function countActiveFilters(filters: RosterFilters) {
  return Object.values(filters).filter((value) => value !== undefined).length;
}

function matchesFilters(item: RosterItem, filters: RosterFilters) {
  // Some saved students have a unique weapon but fewer stars, which the game doesn't allow
  const starLevel = item.ueLevel ? 5 : item.starLevel;

  return (
    starLevel >= (filters.minStarLevel ?? 0) &&
    (item.ueLevel ?? 0) >= (filters.minUELevel ?? 0) &&
    item.level <= (filters.maxLevel ?? Number.POSITIVE_INFINITY) &&
    MINIMUMS.every(({ filter, field }) => item[field] >= (filters[filter] ?? 0))
  );
}

export function listRosterItems(
  items: RosterItem[],
  { search, filters, sort }: RosterListOptions,
) {
  const matches = searchRosterItems(items, search).filter((item) =>
    matchesFilters(item, filters),
  );

  return sort === "default" ? matches : matches.sort(SORT_COMPARATORS[sort]);
}
