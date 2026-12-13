import type { LayoutStudent } from "@/lib/data/layout-students";
import { commandScore } from "@/lib/text-score";
import type { StarLevel, UELevel } from "@/lib/types";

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

const TIE_EPSILON = 0.001;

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

export type EchelonBlock = "strikers" | "specials";

export type ParsedEchelonLine = {
  block: EchelonBlock;
  input: string;
  item: EchelonItem;
  candidates: LayoutStudent[];
};

export function parseEchelonLines(
  students: LayoutStudent[],
  raw: string,
): ParsedEchelonLine[] {
  const lines: ParsedEchelonLine[] = [];

  const [strikerBlock, specialBlock] = raw.split(/\n-{2,}\n/);

  function parseStudentLine(
    l: string,
  ): Omit<ParsedEchelonLine, "block"> | null {
    let line = l.trim();
    if (!line) {
      return null;
    }

    // Name + Flags
    const components = line.split(":");
    const nameAndFlags = components[0].trim();
    line = components.slice(1).join(":").trim();

    // Flags
    let borrowed: boolean | undefined;
    let starter: boolean | undefined;
    let starterOrder: number | undefined;

    const flagMatch = nameAndFlags.match(/\[([AS\d]+)\]/i);
    let namePart = nameAndFlags;

    if (flagMatch) {
      const flags = flagMatch[1];
      starter = /S/i.test(flags);
      borrowed = /A/i.test(flags);
      const orderMatch = flags.match(/\d+/);
      if (orderMatch) {
        const parsedOrder = Number.parseInt(orderMatch[0], 10);
        if (!Number.isNaN(parsedOrder)) {
          starterOrder = Math.max(1, parsedOrder);
        }
      }

      namePart = nameAndFlags.replace(flagMatch[0], "").trim();
    }

    // Student
    const candidates = findStudentCandidates(students, namePart);
    if (candidates.length === 0) {
      return {
        input: namePart,
        item: null,
        candidates,
      };
    }

    const studentItem: EchelonStudentItem = {
      student: candidates[0],
      starter,
      starterOrder,
      borrowed,
    };
    // Level
    const levelMatch = line.match(/^(?:lv|LV)\s*\.?\s*(\d+)/i);
    if (levelMatch) {
      const level = Number.parseInt(levelMatch[1], 10);

      if (!Number.isNaN(level)) {
        studentItem.level = Math.min(Math.max(level, 1), 90);
      }

      line = line.substring(levelMatch[0].length).trim();
    }

    // Star Level
    const starMatch = line.match(/^(\d)\*/);
    if (starMatch) {
      const starLevel = Number.parseInt(starMatch[1], 10);

      if (!Number.isNaN(starLevel)) {
        studentItem.starLevel = Math.min(
          Math.max(starLevel, 1),
          5,
        ) as StarLevel;
      }

      line = line.substring(starMatch[0].length).trim();
    }

    // UE Level
    const ueMatch = line.match(/^(?:UE|UW|EW)(\d+)/i);
    if (ueMatch) {
      const ueLevel = Number.parseInt(ueMatch[1], 10);

      if (!Number.isNaN(ueLevel)) {
        if (ueLevel <= 30) {
          studentItem.ueLevel = 1;
        } else if (ueLevel <= 40) {
          studentItem.ueLevel = 2;
        } else if (ueLevel <= 50) {
          studentItem.ueLevel = 3;
        } else {
          studentItem.ueLevel = 4;
        }
      }

      line = line.substring(ueMatch[0].length).trim();
    }

    return {
      input: namePart,
      item: studentItem,
      candidates,
    };
  }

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
      const parsed = parseStudentLine(line);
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

    const block: EchelonBlock =
      line.block === "strikers"
        ? item?.student.combatClass === "Support"
          ? "specials"
          : "strikers"
        : item?.student.combatClass === "Main"
          ? "strikers"
          : "specials";

    data[block].push(item);
  });

  return data;
}

export function parseEchelon(
  students: LayoutStudent[],
  raw: string,
): EchelonData {
  return assembleEchelon(parseEchelonLines(students, raw));
}
