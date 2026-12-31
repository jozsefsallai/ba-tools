import type { RosterItem } from "@/app/[locale]/rosters/_lib/roster-items";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { isRecord, parseJustinPlannerFile } from "@/lib/justin-planner";
import {
  type StudentStorageItem,
  studentStorage,
} from "@/lib/storage/students";
import { ROSTER_EXCLUDED_DEV_NAME } from "@/lib/student-utils";
import type { StarLevel, UELevel } from "@/lib/types";

const EXPORTED_FORMS: Record<string, string | undefined> = {
  hoshino_battle_dealer: "hoshino_battle_tank",
  shunling_swimsuit: "shun_swimsuit",
};

// Only the parts of Justin's planner export that rosters import and export.
export type JustinPlannerCharacterStats = {
  level: string;
  ue_level: string;
  bond: string;
  ex: string;
  basic: string;
  passive: string;
  sub: string;
  gear1: string;
  gear2: string;
  gear3: string;
  bond_gear: string;
  book_hp: string;
  book_atk: string;
  book_heal: string;
  star: number;
  ue: number;
};

export type JustinPlannerCharacterData = {
  id: string;
  name: string;
  current: JustinPlannerCharacterStats;
  target: JustinPlannerCharacterStats;
};

export type JustinPlannerExportData = {
  exportVersion: 2;
  characters: JustinPlannerCharacterData[];
};

// Rosters don't have the unique weapon's level, so it's left as it is
type JustinPlannerRosterStats = Omit<JustinPlannerCharacterStats, "ue_level">;

export function justinToStudentStorageItems(
  students: LayoutStudent[],
  data: JustinPlannerExportData,
): StudentStorageItem[] {
  const items: StudentStorageItem[] = [];

  for (const chara of data.characters) {
    const student = students.find(
      (s) => s.schaleDbId === Number.parseInt(chara.id, 10),
    );

    if (!student) {
      continue;
    }

    const { star, ue } = chara.current;
    const level = Number.parseInt(chara.current.level, 10);
    const bond = Number.parseInt(chara.current.bond, 10);

    items.push({
      id: student.id,
      level: Number.isNaN(level) ? undefined : level,
      starLevel: star === 0 ? undefined : (star as StarLevel),
      ueLevel: ue === 0 ? undefined : (ue as UELevel),
      bond: Number.isNaN(bond) ? undefined : bond,
    });
  }

  return items;
}

export function importJustinPlannerData(
  students: LayoutStudent[],
  data: JustinPlannerExportData,
) {
  const items = justinToStudentStorageItems(students, data);

  for (const item of items) {
    studentStorage.addOrUpdateStudent(item);
  }
}

function createDefaultRosterItem(student: LayoutStudent): RosterItem {
  return {
    student,
    starLevel: student.rarity as StarLevel,
    ueLevel: null,
    level: 1,
    relationshipRank: 1,
    ex: 1,
    basic: 1,
    enhanced: 1,
    sub: 1,
    equipmentSlot1: 0,
    equipmentSlot2: 0,
    equipmentSlot3: 0,
    equipmentSlot4: 0,
    attackLevel: 0,
    hpLevel: 0,
    healLevel: 0,
    featuredBorrowSlot: null,
  };
}

function parseJustinStat(value: string, fallback: number): number {
  const parsed = Number.parseInt(value, 10);

  return Number.isNaN(parsed) ? fallback : parsed;
}

function justinStatsToRosterFields(
  stats: JustinPlannerCharacterStats,
  defaults: RosterItem,
): Omit<RosterItem, "student"> {
  const starLevel =
    stats.star === 0 ? defaults.starLevel : (stats.star as StarLevel);

  const ueLevel = stats.ue === 0 ? null : (stats.ue as UELevel);

  return {
    starLevel,
    ueLevel,
    level: parseJustinStat(stats.level, defaults.level),
    relationshipRank: parseJustinStat(stats.bond, defaults.relationshipRank),
    ex: parseJustinStat(stats.ex, defaults.ex),
    basic: parseJustinStat(stats.basic, defaults.basic),
    enhanced: parseJustinStat(stats.passive, defaults.enhanced),
    sub: parseJustinStat(stats.sub, defaults.sub),
    equipmentSlot1: parseJustinStat(stats.gear1, defaults.equipmentSlot1),
    equipmentSlot2: parseJustinStat(stats.gear2, defaults.equipmentSlot2),
    equipmentSlot3: parseJustinStat(stats.gear3, defaults.equipmentSlot3),
    equipmentSlot4: parseJustinStat(stats.bond_gear, defaults.equipmentSlot4),
    attackLevel: parseJustinStat(stats.book_atk, defaults.attackLevel),
    hpLevel: parseJustinStat(stats.book_hp, defaults.hpLevel),
    healLevel: parseJustinStat(stats.book_heal, defaults.healLevel),
    featuredBorrowSlot: null,
  };
}

function rosterItemToJustinStats(item: RosterItem): JustinPlannerRosterStats {
  return {
    level: String(item.level),
    bond: String(item.relationshipRank),
    ex: String(item.ex),
    basic: String(item.basic),
    passive: String(item.enhanced),
    sub: String(item.sub),
    gear1: String(item.equipmentSlot1),
    gear2: String(item.equipmentSlot2),
    gear3: String(item.equipmentSlot3),
    bond_gear: String(item.equipmentSlot4),
    book_hp: String(item.hpLevel),
    book_atk: String(item.attackLevel),
    book_heal: String(item.healLevel),
    star: item.starLevel,
    ue: item.ueLevel ?? 0,
  };
}

export function justinToRosterItems(
  students: LayoutStudent[],
  data: JustinPlannerExportData,
): RosterItem[] {
  const items = new Map<string, RosterItem>();
  const dealer = students.find(({ id }) => id === "hoshino_battle_dealer");

  for (const chara of data.characters) {
    const plannerStudent = students.find(
      (s) => s.schaleDbId === Number.parseInt(chara.id, 10),
    );

    const isTank = plannerStudent?.devName === ROSTER_EXCLUDED_DEV_NAME;
    const student = isTank ? dealer : plannerStudent;

    if (!student || (!isTank && items.has(student.id))) {
      continue;
    }

    const defaults = createDefaultRosterItem(student);
    const fields = justinStatsToRosterFields(chara.current, defaults);

    items.set(student.id, {
      student,
      ...fields,
    });
  }

  return Array.from(items.values());
}

export function toJustinPlannerForms(
  items: RosterItem[],
  students: LayoutStudent[],
): RosterItem[] {
  return items.flatMap((item) => {
    const formId = EXPORTED_FORMS[item.student.id];

    if (!formId) {
      return [
        item,
      ];
    }

    if (items.some(({ student }) => student.id === formId)) {
      return [];
    }

    const student = students.find(({ id }) => id === formId);

    return [
      student
        ? {
            ...item,
            student,
          }
        : item,
    ];
  });
}

/**
 * A partial import changes only the current values it lists. The planner keeps
 * everything else, raises targets that are now below the current values, and
 * adds the students it didn't have.
 */
export function rosterItemsToJustinPlanner(items: RosterItem[]) {
  return JSON.stringify(
    {
      exportVersion: 2,
      import_type: "partial",
      characters: items.map((item) => ({
        id: String(item.student.schaleDbId),
        name: item.student.name,
        current: rosterItemToJustinStats(item),
      })),
    },
    null,
    2,
  );
}

function newJustinCharacter(item: RosterItem): JustinPlannerCharacterData {
  const stats = {
    ...rosterItemToJustinStats(item),
    ue_level: "0",
  };

  return {
    id: String(item.student.schaleDbId),
    name: item.student.name,
    current: stats,
    target: stats,
  };
}

function updateJustinCharacter(character: unknown, item: RosterItem) {
  if (
    !isRecord(character) ||
    !isRecord(character.current) ||
    !isRecord(character.target)
  ) {
    throw new Error("Not a character from Justin's Planner");
  }

  const stats = rosterItemToJustinStats(item);
  const target = character.target;

  const raised = Object.entries(stats).filter(
    ([key, value]) => Number(target[key]) < Number(value),
  );

  return {
    ...character,
    current: {
      ...character.current,
      ...stats,
    },
    target: {
      ...target,
      ...Object.fromEntries(raised),
    },
  };
}

/** Does what a partial import would, for planners that don't support them. */
export function updateJustinPlannerFile(base: string, items: RosterItem[]) {
  const data = parseJustinPlannerFile(base);

  if (data.exportVersion !== 2) {
    throw new Error("Unsupported Justin's Planner export");
  }

  const added = new Map(
    items.map((item) => [
      String(item.student.schaleDbId),
      item,
    ]),
  );

  const updated = data.characters.map((character) => {
    const id = isRecord(character) ? String(character.id) : "";
    const item = added.get(id);

    if (!item) {
      return character;
    }

    added.delete(id);

    return updateJustinCharacter(character, item);
  });

  const order = data.character_order;

  return JSON.stringify({
    ...data,
    characters: [
      ...updated,
      ...Array.from(added.values(), newJustinCharacter),
    ],
    ...(Array.isArray(order) && {
      character_order: [
        ...order,
        ...added.keys(),
      ],
    }),
  });
}
