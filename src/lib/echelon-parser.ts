import type { LayoutStudent } from "@/lib/data/layout-students";
import { clamp } from "@/lib/math";
import { commandScore } from "@/lib/text-score";
import type { StarLevel, UELevel } from "@/lib/types";

const TIE_EPSILON = 0.001;

export type EchelonStudentItem = {
  student: LayoutStudent;
  level?: number;
  starLevel?: StarLevel;
  ueLevel?: UELevel;
  starter?: boolean;
  starterOrder?: number;
  borrowed?: boolean;
};

export type EchelonItem = EchelonStudentItem | null;

export type EchelonData = {
  strikers: EchelonItem[];
  specials: EchelonItem[];
};

export type EchelonBlock = "strikers" | "specials";

export type ParsedEchelonLine = {
  block: EchelonBlock;
  input: string;
  item: EchelonItem;
  candidates: LayoutStudent[];
};

type StudentLineFlags = Pick<
  EchelonStudentItem,
  "starter" | "starterOrder" | "borrowed"
>;

type NameAndFlags = {
  name: string;
  flags: StudentLineFlags;
};

function normalizeName(value: string) {
  return value.toLowerCase().trim().replaceAll(".", "");
}

function findStudentCandidates(
  students: LayoutStudent[],
  input: string,
): LayoutStudent[] {
  const scores = new Map<string, number>();

  const normalizedInput = normalizeName(input);

  const matches = students
    .filter((student) => {
      const score = commandScore(
        student.name,
        normalizedInput,
        student.searchTags,
      );

      if (score > 0.15) {
        scores.set(student.id, score);
        return true;
      }

      return false;
    })
    .sort((a, b) => {
      const scoreA = scores.get(a.id) ?? 0;
      const scoreB = scores.get(b.id) ?? 0;

      if (scoreA === scoreB) {
        return a.name.localeCompare(b.name);
      }

      return scoreB - scoreA;
    });

  if (matches.length === 0) {
    return [];
  }

  const topScore = scores.get(matches[0].id) ?? 0;

  const tied = matches.filter(
    (student) => topScore - (scores.get(student.id) ?? 0) < TIE_EPSILON,
  );

  if (tied.length === 1) {
    return tied;
  }

  const exact = tied.filter(
    (student) =>
      normalizeName(student.name) === normalizedInput ||
      student.searchTags.some((tag) => normalizeName(tag) === normalizedInput),
  );

  if (exact.length === 1) {
    return exact;
  }

  return tied;
}

// Flags in brackets after the name: S for a starter (with its order as a
// number), A for a borrowed (assist) student.
function parseFlags(nameAndFlags: string): NameAndFlags {
  const flagMatch = nameAndFlags.match(/\[([AS\d]+)\]/i);

  if (!flagMatch) {
    return {
      name: nameAndFlags,
      flags: {},
    };
  }

  const flags = flagMatch[1];
  const orderMatch = flags.match(/\d+/);

  const parsedOrder = orderMatch
    ? Number.parseInt(orderMatch[0], 10)
    : Number.NaN;

  const lineFlags: StudentLineFlags = {
    starter: /S/i.test(flags),
    borrowed: /A/i.test(flags),
    starterOrder: Number.isNaN(parsedOrder)
      ? undefined
      : Math.max(1, parsedOrder),
  };

  return {
    name: nameAndFlags.replace(flagMatch[0], "").trim(),
    flags: lineFlags,
  };
}

function ueLevelFromWeaponLevel(weaponLevel: number): UELevel {
  if (weaponLevel <= 30) {
    return 1;
  }

  if (weaponLevel <= 40) {
    return 2;
  }

  if (weaponLevel <= 50) {
    return 3;
  }

  return 4;
}

// A line reads "Name [flags]: Lv90 5* UE40", every part after the name
// optional.
function parseStudentLine(
  students: LayoutStudent[],
  rawLine: string,
): Omit<ParsedEchelonLine, "block"> | null {
  let line = rawLine.trim();

  if (!line) {
    return null;
  }

  const components = line.split(":");
  const { name, flags } = parseFlags(components[0].trim());

  line = components.slice(1).join(":").trim();

  const candidates = findStudentCandidates(students, name);

  if (candidates.length === 0) {
    return {
      input: name,
      item: null,
      candidates,
    };
  }

  const studentItem: EchelonStudentItem = {
    student: candidates[0],
    starter: flags.starter,
    starterOrder: flags.starterOrder,
    borrowed: flags.borrowed,
  };

  const levelMatch = line.match(/^(?:lv|LV)\s*\.?\s*(\d+)/i);

  if (levelMatch) {
    const level = Number.parseInt(levelMatch[1], 10);

    if (!Number.isNaN(level)) {
      studentItem.level = clamp(level, 1, 90);
    }

    line = line.substring(levelMatch[0].length).trim();
  }

  const starMatch = line.match(/^(\d)\*/);

  if (starMatch) {
    const starLevel = Number.parseInt(starMatch[1], 10);

    if (!Number.isNaN(starLevel)) {
      studentItem.starLevel = clamp(starLevel, 1, 5) as StarLevel;
    }

    line = line.substring(starMatch[0].length).trim();
  }

  const ueMatch = line.match(/^(?:UE|UW|EW)(\d+)/i);

  if (ueMatch) {
    const weaponLevel = Number.parseInt(ueMatch[1], 10);

    if (!Number.isNaN(weaponLevel)) {
      studentItem.ueLevel = ueLevelFromWeaponLevel(weaponLevel);
    }
  }

  return {
    input: name,
    item: studentItem,
    candidates,
  };
}

export function parseEchelonLines(
  students: LayoutStudent[],
  raw: string,
): ParsedEchelonLine[] {
  const lines: ParsedEchelonLine[] = [];

  const [strikerBlock, specialBlock] = raw.split(/\n-{2,}\n/);

  const blocks: [
    EchelonBlock,
    string | undefined,
  ][] = [
    [
      "strikers",
      strikerBlock,
    ],
    [
      "specials",
      specialBlock,
    ],
  ];

  for (const [block, text] of blocks) {
    if (!text) {
      continue;
    }

    for (const line of text.split("\n")) {
      const parsed = parseStudentLine(students, line);

      lines.push({
        block,
        input: parsed?.input ?? "",
        item: parsed?.item ?? null,
        candidates: parsed?.candidates ?? [],
      });
    }
  }

  return lines;
}

// A student listed in the wrong block goes where its combat class belongs;
// empty slots stay in their block.
function blockForItem(listedIn: EchelonBlock, item: EchelonItem): EchelonBlock {
  if (listedIn === "strikers") {
    return item?.student.combatClass === "Support" ? "specials" : "strikers";
  }

  return item?.student.combatClass === "Main" ? "strikers" : "specials";
}

export function assembleEchelon(
  lines: ParsedEchelonLine[],
  choices: ReadonlyMap<number, LayoutStudent> = new Map(),
): EchelonData {
  const data: EchelonData = {
    strikers: [],
    specials: [],
  };

  lines.forEach((line, index) => {
    const chosen = choices.get(index);

    const item: EchelonItem =
      line.item && chosen
        ? {
            ...line.item,
            student: chosen,
          }
        : line.item;

    data[blockForItem(line.block, item)].push(item);
  });

  return data;
}

export function parseEchelon(
  students: LayoutStudent[],
  raw: string,
): EchelonData {
  return assembleEchelon(parseEchelonLines(students, raw));
}
