import type { LayoutStudent } from "@/lib/data/layout-students";
import type { NumericField } from "@/lib/roster-scan/types";
import { orderStudentsByFuzzyNameQuery } from "@/lib/student-search-query";
import { ROSTER_EXCLUDED_DEV_NAME } from "@/lib/student-utils";
import type {
  BorrowSlotGameMode,
  GameServer,
  StarLevel,
  UELevel,
} from "@/lib/types";
import type { Doc } from "~convex/dataModel";

// Few students are above this, so maxing one shouldn't claim more
const MAXED_RELATIONSHIP_RANK = 50;

export const SKILL_FIELDS: NumericField[] = [
  "ex",
  "basic",
  "enhanced",
  "sub",
];

export const EQUIPMENT_FIELDS: NumericField[] = [
  "equipmentSlot1",
  "equipmentSlot2",
  "equipmentSlot3",
];

export const TALENT_FIELDS: NumericField[] = [
  "hpLevel",
  "attackLevel",
  "healLevel",
];

export const BUILD_LIMITS: Record<NumericField, BuildLimits> = {
  level: {
    min: 1,
    max: 90,
  },
  relationshipRank: {
    min: 1,
    max: 100,
  },
  ex: {
    min: 1,
    max: 5,
  },
  basic: {
    min: 1,
    max: 10,
  },
  enhanced: {
    min: 1,
    max: 10,
  },
  sub: {
    min: 1,
    max: 10,
  },
  equipmentSlot1: {
    min: 0,
    max: 10,
  },
  equipmentSlot2: {
    min: 0,
    max: 10,
  },
  equipmentSlot3: {
    min: 0,
    max: 10,
  },
  equipmentSlot4: {
    min: 0,
    max: 2,
  },
  attackLevel: {
    min: 0,
    max: 25,
  },
  hpLevel: {
    min: 0,
    max: 25,
  },
  healLevel: {
    min: 0,
    max: 25,
  },
};

type SavedRosterStudent = Doc<"roster">["students"][number];

type BuildLimits = {
  min: number;
  max: number;
};

export type RosterItem = Record<NumericField, number> & {
  student: LayoutStudent;
  starLevel: StarLevel;
  ueLevel: UELevel | null;
  featuredBorrowSlot: BorrowSlotGameMode | null;
};

export function studentShortName({ name }: Pick<LayoutStudent, "name">) {
  return name.split(" / ")[0];
}

export function starsText({ starLevel, ueLevel }: RosterItem) {
  return ueLevel ? `UE ${ueLevel}` : `★${starLevel}`;
}

export function skillsText({ ex, basic, enhanced, sub }: RosterItem) {
  return [
    ex,
    basic,
    enhanced,
    sub,
  ].join(" / ");
}

export function equipmentText(item: RosterItem) {
  const tiers = [
    item.equipmentSlot1,
    item.equipmentSlot2,
    item.equipmentSlot3,
  ];

  if (item.equipmentSlot4 > 0) {
    tiers.push(item.equipmentSlot4);
  }

  return tiers.map((tier) => `T${tier}`).join(" ");
}

export function hasBondGearOnServer(
  student: LayoutStudent,
  gameServer: GameServer,
) {
  if (gameServer === "JP") {
    return student.hasBondGearJP;
  }

  if (gameServer === "CN") {
    return student.hasBondGearCN;
  }

  return student.hasBondGearGlobal;
}

export function maxedBuild(
  item: RosterItem,
  gameServer: GameServer,
): Partial<RosterItem> {
  const hasBondGear = hasBondGearOnServer(item.student, gameServer);

  return {
    starLevel: 5,
    ueLevel: 4,
    level: BUILD_LIMITS.level.max,
    relationshipRank: Math.max(item.relationshipRank, MAXED_RELATIONSHIP_RANK),
    ex: BUILD_LIMITS.ex.max,
    basic: BUILD_LIMITS.basic.max,
    enhanced: BUILD_LIMITS.enhanced.max,
    sub: BUILD_LIMITS.sub.max,
    equipmentSlot1: BUILD_LIMITS.equipmentSlot1.max,
    equipmentSlot2: BUILD_LIMITS.equipmentSlot2.max,
    equipmentSlot3: BUILD_LIMITS.equipmentSlot3.max,
    equipmentSlot4: hasBondGear
      ? BUILD_LIMITS.equipmentSlot4.max
      : item.equipmentSlot4,
    attackLevel: BUILD_LIMITS.attackLevel.max,
    hpLevel: BUILD_LIMITS.hpLevel.max,
    healLevel: BUILD_LIMITS.healLevel.max,
  };
}

export function createRosterItem(
  student: LayoutStudent,
  savedItem?: SavedRosterStudent,
): RosterItem {
  return {
    student,
    starLevel: savedItem?.starLevel ?? (student.rarity as StarLevel),
    ueLevel: savedItem?.ueLevel ?? null,
    level: savedItem?.level ?? 1,
    relationshipRank: savedItem?.relationshipRank ?? 1,
    ex: savedItem?.ex ?? 1,
    basic: savedItem?.basic ?? 1,
    enhanced: savedItem?.enhanced ?? 1,
    sub: savedItem?.sub ?? 1,
    equipmentSlot1: savedItem?.equipmentSlot1 ?? 0,
    equipmentSlot2: savedItem?.equipmentSlot2 ?? 0,
    equipmentSlot3: savedItem?.equipmentSlot3 ?? 0,
    equipmentSlot4: savedItem?.equipmentSlot4 ?? 0,
    attackLevel: savedItem?.attackLevel ?? 0,
    hpLevel: savedItem?.hpLevel ?? 0,
    healLevel: savedItem?.healLevel ?? 0,
    featuredBorrowSlot: savedItem?.featuredBorrowSlot ?? null,
  };
}

export function savedRosterItems(
  saved: SavedRosterStudent[],
  students: LayoutStudent[],
): RosterItem[] {
  return saved.flatMap((item) => {
    const student = students.find((s) => s.id === item.studentId);

    if (!student || student.devName === ROSTER_EXCLUDED_DEV_NAME) {
      return [];
    }

    return [
      createRosterItem(student, item),
    ];
  });
}

export function toSavedRosterStudents(
  items: RosterItem[],
): SavedRosterStudent[] {
  return items.map((item) => ({
    studentId: item.student.id,
    starLevel: item.starLevel,
    ueLevel: item.ueLevel ?? undefined,
    level: item.level,
    relationshipRank: item.relationshipRank,
    ex: item.ex,
    basic: item.basic,
    enhanced: item.enhanced,
    sub: item.sub,
    equipmentSlot1: item.equipmentSlot1,
    equipmentSlot2: item.equipmentSlot2,
    equipmentSlot3: item.equipmentSlot3,
    equipmentSlot4: item.equipmentSlot4,
    attackLevel: item.attackLevel,
    hpLevel: item.hpLevel,
    healLevel: item.healLevel,
    featuredBorrowSlot: item.featuredBorrowSlot ?? undefined,
  }));
}

export function compareRosterItem(a: RosterItem, b: RosterItem): boolean {
  return (
    a.student.id === b.student.id &&
    a.starLevel === b.starLevel &&
    (a.ueLevel ?? null) === (b.ueLevel ?? null) &&
    a.level === b.level &&
    a.relationshipRank === b.relationshipRank &&
    a.ex === b.ex &&
    a.basic === b.basic &&
    a.enhanced === b.enhanced &&
    a.sub === b.sub &&
    a.equipmentSlot1 === b.equipmentSlot1 &&
    a.equipmentSlot2 === b.equipmentSlot2 &&
    a.equipmentSlot3 === b.equipmentSlot3 &&
    a.equipmentSlot4 === b.equipmentSlot4 &&
    a.attackLevel === b.attackLevel &&
    a.hpLevel === b.hpLevel &&
    a.healLevel === b.healLevel &&
    (a.featuredBorrowSlot ?? null) === (b.featuredBorrowSlot ?? null)
  );
}

export function searchRosterItems(items: RosterItem[], query: string) {
  const trimmed = query.trim();

  if (!trimmed) {
    return items;
  }

  return orderStudentsByFuzzyNameQuery(
    items.map((item) => ({
      ...item.student,
      item,
    })),
    trimmed,
  ).ordered.map(({ item }) => item);
}

/** Saved students the page can't show, so that saving doesn't drop them. */
export function unknownSavedStudents(
  saved: SavedRosterStudent[],
  studentMap: Record<string, LayoutStudent>,
) {
  return saved.filter(({ studentId }) => !studentMap[studentId]);
}

/** Leaves the other students as they are, even ones the page doesn't know. */
export function updateSavedStudents(
  saved: SavedRosterStudent[],
  items: RosterItem[],
) {
  const updates = toSavedRosterStudents(items);

  const updated = new Map(
    updates.map((student) => [
      student.studentId,
      student,
    ]),
  );

  const known = new Set(saved.map(({ studentId }) => studentId));

  return [
    ...saved.map((student) => updated.get(student.studentId) ?? student),
    ...updates.filter(({ studentId }) => !known.has(studentId)),
  ];
}
