import "server-only";

import { unstable_cache } from "next/cache";
import {
  type DirectoryStats,
  directoryStatsSelect,
} from "@/app/[locale]/students/_lib/directory-stats";
import {
  LAYOUT_GAME_DATA_REVALIDATE,
  STUDENTS_CACHE_TAG,
} from "@/lib/data/layout-cache";
import { layoutStudentSelect } from "@/lib/data/layout-students";
import { db } from "@/lib/db";
import { resolveStudentIdentifier } from "@/lib/student-resolve.server";
import { orderStudentsByFuzzyNameQuery } from "@/lib/student-search-query";
import {
  buildStudentIconUrlFromId,
  buildStudentPortraitUrlFromId,
} from "@/lib/url";
import type {
  AttackType,
  Club,
  CombatClass,
  CombatRole,
  DefenseType,
  School,
  WeaponType,
} from "~prisma";

export const BOND_STORY_SELECT = {
  select: {
    episode: true,
    bondRank: true,
    title: true,
    titleJP: true,
    titleKR: true,
    titleTW: true,
    titleTH: true,
    isReleasedGlobal: true,
    unlocksMemorialLobby: true,
    unlocksBondGear: true,
  },
  orderBy: {
    episode: "asc",
  },
} as const;

export type StudentSearchFilters = {
  query?: string;
  school?: School;
  club?: Club;
  attackType?: AttackType;
  defenseType?: DefenseType;
  combatClass?: CombatClass;
  combatRole?: CombatRole;
  weaponType?: WeaponType;
  rarity?: number;
  /** Only these students. */
  ids?: string[];
  limit: number;
};

export const getCachedScannableStudents = unstable_cache(
  () =>
    db.student.findMany({
      select: {
        id: true,
        devName: true,
        name: true,
        nameJP: true,
        nameKR: true,
        nameTW: true,
        nameTH: true,
        equipment: true,
      },
      orderBy: {
        defaultOrder: "asc",
      },
    }),
  [
    "scannable-students",
  ],
  {
    revalidate: LAYOUT_GAME_DATA_REVALIDATE,
    tags: [
      STUDENTS_CACHE_TAG,
    ],
  },
);

export const getCachedStudents = unstable_cache(
  () =>
    db.student.findMany({
      select: layoutStudentSelect,
      orderBy: {
        defaultOrder: "asc",
      },
    }),
  [
    "layout-students-v2",
  ],
  {
    revalidate: LAYOUT_GAME_DATA_REVALIDATE,
    tags: [
      STUDENTS_CACHE_TAG,
    ],
  },
);

export const getCachedDirectoryStats = unstable_cache(
  async () => {
    const rows = await db.student.findMany({
      select: directoryStatsSelect,
    });

    const stats: Record<string, DirectoryStats> = {};

    for (const { id, ...rest } of rows) {
      stats[id] = rest;
    }

    return stats;
  },
  [
    "students-directory-stats",
  ],
  {
    revalidate: LAYOUT_GAME_DATA_REVALIDATE,
    tags: [
      STUDENTS_CACHE_TAG,
    ],
  },
);

const studentSummarySelect = {
  id: true,
  name: true,
  devName: true,
  school: true,
  club: true,
  combatClass: true,
  combatRole: true,
  combatPosition: true,
  attackType: true,
  defenseType: true,
  weaponType: true,
  rarity: true,
  searchTags: true,
} as const;

const studentGiftSelect = {
  select: {
    id: true,
    name: true,
    rarity: true,
  },
};

const studentVariantSelect = {
  select: {
    id: true,
    name: true,
    devName: true,
  },
};

export function studentMediaUrls(id: string) {
  return {
    iconUrl: buildStudentIconUrlFromId(id),
    portraitUrl: buildStudentPortraitUrlFromId(id),
  };
}

export async function searchStudents(filters: StudentSearchFilters) {
  const { query, limit, ids, ...rest } = filters;

  const structuralFilters = [
    ...Object.entries(rest)
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => ({
        [key]: value,
      })),
    ...(ids
      ? [
          {
            id: {
              in: ids,
            },
          },
        ]
      : []),
  ];

  const where =
    structuralFilters.length > 0
      ? {
          AND: structuralFilters,
        }
      : undefined;

  const searchInput = query?.trim();

  if (!searchInput) {
    const students = await db.student.findMany({
      where,
      orderBy: {
        defaultOrder: "asc",
      },
      take: limit,
      select: studentSummarySelect,
    });

    return students.map((student) => ({
      ...student,
      matchScore: undefined as number | undefined,
    }));
  }

  const candidates = await db.student.findMany({
    where,
    orderBy: {
      defaultOrder: "asc",
    },
    select: studentSummarySelect,
  });

  const { ordered, primaryScores, secondaryScores } =
    orderStudentsByFuzzyNameQuery(candidates, searchInput);

  return ordered.slice(0, limit).map((student) => ({
    ...student,
    matchScore:
      primaryScores.get(student.id) ?? secondaryScores.get(student.id) ?? 0,
  }));
}

export async function getStudentDetails(identifier: string) {
  const resolved = await resolveStudentIdentifier(identifier);

  if (!resolved) {
    return null;
  }

  return await db.student.findUnique({
    where: {
      id: resolved.id,
    },
    include: {
      giftsAdored: studentGiftSelect,
      giftsLoved: studentGiftSelect,
      giftsLiked: studentGiftSelect,
      baseVariant: studentVariantSelect,
      variants: studentVariantSelect,
      bondStories: BOND_STORY_SELECT,
    },
  });
}
