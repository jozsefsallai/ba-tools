import type {
  SeparatorItem,
  StudentItem,
  TextItem,
  TimelineItem,
} from "@/app/[locale]/timeline-visualizer/_components/timeline-preview";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { getShorthand } from "@/lib/student-utils";
import { commandScore } from "@/lib/text-score";

const MIN_NAME_MATCH_SCORE = 0.15;

// "Student → Target, Target"
const TARGETED_STUDENT_PATTERN = /^(.+?)\s*(?:→|->)\s*(.+)$/;
const COPY_MARKER_PATTERN = /^c$/i;

// Tokens: newlines, {text}, [bracketed], (parenthesized) and bare words.
const TOKEN_PATTERN = /\n|\{[^}]*}|\[[^\]]*]|\([^)]*\)|[^\s[\](){}]+/g;

type ParsedTimelineItem =
  | Omit<StudentItem, "id">
  | Omit<SeparatorItem, "id">
  | Omit<TextItem, "id">;

type ParseTimelineResult = {
  items: ParsedTimelineItem[];
  unresolved: string[];
};

type StudentTokenData =
  | {
      student: LayoutStudent;
      target?: LayoutStudent;
      extraTargets?: LayoutStudent[];
    }
  | undefined;

function buildShorthandIndex(
  students: LayoutStudent[],
): Map<string, LayoutStudent> {
  const index = new Map<string, LayoutStudent>();

  for (const student of students) {
    const shorthand = getShorthand(student).trim().toLowerCase();

    if (!shorthand || index.has(shorthand)) {
      continue;
    }

    index.set(shorthand, student);
  }

  return index;
}

function resolveStudent(
  shorthandIndex: Map<string, LayoutStudent>,
  students: LayoutStudent[],
  raw: string,
): LayoutStudent | null {
  const normalized = raw.trim().toLowerCase();

  if (!/\p{L}/u.test(normalized)) {
    return null;
  }

  const exactMatch = shorthandIndex.get(normalized);

  if (exactMatch) {
    return exactMatch;
  }

  const normalizedInput = normalized.replaceAll(".", "");
  const scores = new Map<string, number>();

  return (
    students
      .filter((student) => {
        const score = commandScore(
          student.name,
          normalizedInput,
          student.searchTags ?? [],
        );

        if (score > MIN_NAME_MATCH_SCORE) {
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
      })[0] ?? null
  );
}

function resolveTargetedStudent(
  targetMatch: RegExpMatchArray,
  shorthandIndex: Map<string, LayoutStudent>,
  students: LayoutStudent[],
): StudentTokenData {
  const sourceStudent = resolveStudent(
    shorthandIndex,
    students,
    targetMatch[1],
  );

  const targetStudents = targetMatch[2]
    .split(",")
    .map((target) => resolveStudent(shorthandIndex, students, target));

  if (!sourceStudent || targetStudents.some((target) => !target)) {
    return undefined;
  }

  const [target, ...extraTargets] = targetStudents as LayoutStudent[];

  return {
    student: sourceStudent,
    target,
    extraTargets,
  };
}

function parseStudentToken(
  token: string,
  shorthandIndex: Map<string, LayoutStudent>,
  students: LayoutStudent[],
): StudentTokenData {
  if (token.startsWith("(") && token.endsWith(")")) {
    const targetMatch = token
      .slice(1, -1)
      .trim()
      .match(TARGETED_STUDENT_PATTERN);

    return targetMatch
      ? resolveTargetedStudent(targetMatch, shorthandIndex, students)
      : undefined;
  }

  if (token.startsWith("[") && token.endsWith("]")) {
    return undefined;
  }

  const student = resolveStudent(shorthandIndex, students, token);

  if (!student) {
    return undefined;
  }

  return {
    student,
  };
}

function emitVerticalSeparators(items: ParsedTimelineItem[], count: number) {
  for (let i = 0; i < count; i += 1) {
    items.push({
      type: "separator",
      orientation: "vertical",
    });
  }
}

// The text format has no horizontal separators, separator sizes, skill card
// variants or highlight colors, so those are left out.
export function serializeTimelineToText(items: TimelineItem[]): string {
  let output = "";

  for (const item of items) {
    if (item.type === "separator" && item.orientation === "horizontal") {
      continue;
    }

    if (item.type === "separator" && item.orientation === "vertical") {
      output += "\n";
      continue;
    }

    if (item.type === "text") {
      output += `{${item.text.split("\n").join(" ")}} `;
      continue;
    }

    if (item.type === "student") {
      const shorthand = getShorthand(item.student);

      let entry = "";

      if (item.trigger) {
        entry += item.trigger.includes(" ")
          ? `\n[${item.trigger}] `
          : `\n${item.trigger} `;
      }

      const targetShorthands = [
        item.target,
        ...(item.extraTargets ?? []),
      ]
        .filter((target): target is LayoutStudent => !!target)
        .map(getShorthand);

      if (targetShorthands.length > 0) {
        const targets = targetShorthands.join(", ");
        entry += `(${shorthand} → ${targets}) `;
      } else {
        entry += `${shorthand} `;
      }

      if (item.notes) {
        entry += `[${item.notes.split("\n").join(" ")}] `;
      }

      if (item.copy) {
        entry += "(C) ";
      }

      output += entry;
    }
  }

  return output.trim();
}

export function parseTimelineFromText(
  raw: string,
  students: LayoutStudent[],
): ParseTimelineResult {
  const shorthandIndex = buildShorthandIndex(students);
  const unresolved: string[] = [];
  const items: ParsedTimelineItem[] = [];

  const tokens = raw.match(TOKEN_PATTERN) ?? [];

  let i = 0;
  let pendingNewlines = 0;
  let atLineStart = true;
  let activeStudentIndex: number | null = null;

  while (i < tokens.length) {
    const token = tokens[i];

    if (token === "\n") {
      pendingNewlines += 1;
      atLineStart = true;
      activeStudentIndex = null;
      i += 1;
      continue;
    }

    const nextToken = tokens[i + 1];
    const isBracketToken = token.startsWith("[") && token.endsWith("]");
    const isBareToken = !token.startsWith("[") && !token.startsWith("(");
    const canBeTrigger = isBracketToken || isBareToken;

    const currentStudentToken = parseStudentToken(
      token,
      shorthandIndex,
      students,
    );

    const nextStudentToken = nextToken
      ? parseStudentToken(nextToken, shorthandIndex, students)
      : undefined;

    if (
      atLineStart &&
      canBeTrigger &&
      nextStudentToken &&
      !currentStudentToken
    ) {
      const trigger = isBracketToken ? token.slice(1, -1).trim() : token.trim();

      // A triggered student starts its own line, so the newline before it
      // isn't a separator.
      const newlinesForSeparators =
        pendingNewlines > 0 ? pendingNewlines - 1 : pendingNewlines;

      emitVerticalSeparators(items, newlinesForSeparators);
      pendingNewlines = 0;

      items.push({
        type: "student",
        student: nextStudentToken.student,
        target: nextStudentToken.target,
        trigger,
      });

      activeStudentIndex = items.length - 1;
      atLineStart = false;
      i += 2;
      continue;
    }

    if (pendingNewlines > 0) {
      emitVerticalSeparators(items, pendingNewlines);
      pendingNewlines = 0;
      activeStudentIndex = null;
    }

    if (token.startsWith("{") && token.endsWith("}")) {
      const textContent = token.slice(1, -1).trim();

      items.push({
        type: "text",
        text: textContent,
      });

      activeStudentIndex = null;
      atLineStart = false;
      i += 1;
      continue;
    }

    if (token.startsWith("[") && token.endsWith("]")) {
      const content = token.slice(1, -1).trim();

      const activeItem =
        activeStudentIndex !== null ? items[activeStudentIndex] : null;

      if (activeItem?.type === "student") {
        const updatedStudent: Omit<StudentItem, "id"> = {
          ...activeItem,
          notes: content,
        };

        items[activeStudentIndex as number] = updatedStudent;
      } else {
        items.push({
          type: "text",
          text: content,
        });

        activeStudentIndex = null;
      }

      atLineStart = false;
      i += 1;
      continue;
    }

    if (token.startsWith("(") && token.endsWith(")")) {
      const content = token.slice(1, -1).trim();

      if (COPY_MARKER_PATTERN.test(content)) {
        const activeItem =
          activeStudentIndex !== null ? items[activeStudentIndex] : null;

        if (activeItem?.type === "student") {
          const updatedStudent: Omit<StudentItem, "id"> = {
            ...activeItem,
            copy: true,
          };

          items[activeStudentIndex as number] = updatedStudent;
        }

        atLineStart = false;
        i += 1;
        continue;
      }

      const targetMatch = content.match(TARGETED_STUDENT_PATTERN);

      if (!targetMatch) {
        unresolved.push(token);
        activeStudentIndex = null;
        atLineStart = false;
        i += 1;
        continue;
      }

      const targetedStudent = resolveTargetedStudent(
        targetMatch,
        shorthandIndex,
        students,
      );

      if (!targetedStudent) {
        unresolved.push(content);
        activeStudentIndex = null;
        atLineStart = false;
        i += 1;
        continue;
      }

      items.push({
        type: "student",
        ...targetedStudent,
      });

      activeStudentIndex = items.length - 1;
      atLineStart = false;
      i += 1;

      continue;
    }

    const studentData = parseStudentToken(token, shorthandIndex, students);

    if (!studentData) {
      unresolved.push(token);
      activeStudentIndex = null;
      atLineStart = false;
      i += 1;

      continue;
    }

    items.push({
      type: "student",
      student: studentData.student,
      target: studentData.target,
    });

    activeStudentIndex = items.length - 1;
    atLineStart = false;
    i += 1;
  }

  if (pendingNewlines > 0) {
    emitVerticalSeparators(items, pendingNewlines);
  }

  return {
    items,
    unresolved,
  };
}
