import { isDeepStrictEqual } from "node:util";

// How much of an unchanged text is kept around the part that changed.
const CONTEXT_LENGTH = 24;

const MAX_CHANGED_LENGTH = 300;

const ONE_LINE_LENGTH = 70;

const WORD_RE = /[\p{Script=Latin}\d.,%]/u;

const LEADING_SPACES_RE = /^ +/;

const TRAILING_SPACES_RE = / +$/;

// Whitespace other than plain spaces, and characters with no width.
const INVISIBLE_RE = /[^\S ]|[\u200b-\u200f]/g;

export type FieldDiff = {
  /** A path like `en.name` when the value is nested. */
  field: string;
  from: unknown;
  to: unknown;
};

type Excerpt = {
  before: string;
  changed: string;
  after: string;
};

export type DescribedDiff = {
  field: string;
  from: Excerpt;
  to: Excerpt;
  isShort: boolean;
};

function isObject(value: unknown): value is object {
  return typeof value === "object" && value !== null;
}

function isList(value: unknown) {
  return Array.isArray(value) && !value.some(isObject);
}

/** The innermost values that differ. Lists of plain values stay whole. */
export function diffValues(
  field: string,
  from: unknown,
  to: unknown,
): FieldDiff[] {
  if (isDeepStrictEqual(from, to)) {
    return [];
  }

  const isNested =
    isObject(from) &&
    isObject(to) &&
    Array.isArray(from) === Array.isArray(to) &&
    !(isList(from) && isList(to));

  if (!isNested) {
    return [
      {
        field,
        from,
        to,
      },
    ];
  }

  const left = from as Record<string, unknown>;
  const right = to as Record<string, unknown>;

  const keys = new Set([
    ...Object.keys(left),
    ...Object.keys(right),
  ]);

  return [
    ...keys,
  ].flatMap((key) =>
    diffValues(field ? `${field}.${key}` : key, left[key], right[key]),
  );
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "(none)";
  }

  if (typeof value === "string") {
    return value || '""';
  }

  if (isList(value)) {
    return (value as unknown[]).map(String).join(", ") || "(empty)";
  }

  return JSON.stringify(value);
}

function showInvisible(text: string) {
  return text.replace(INVISIBLE_RE, (char) =>
    char === "\n"
      ? "↵"
      : `<U+${char.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}>`,
  );
}

function markSpaces(spaces: string) {
  return "␣".repeat(spaces.length);
}

/** Marks the spaces that would go unnoticed: at a value's ends, or alone. */
function showEdgeSpaces(text: string, isStart: boolean, isEnd: boolean) {
  const isBlank = !text.trim();

  const marked =
    isStart || isBlank ? text.replace(LEADING_SPACES_RE, markSpaces) : text;

  return isEnd ? marked.replace(TRAILING_SPACES_RE, markSpaces) : marked;
}

function isWord(char: string | undefined) {
  return char !== undefined && WORD_RE.test(char);
}

/** How many characters two texts start with in common, in whole words. */
function commonLength(a: string[], b: string[]) {
  let length = 0;

  while (length < a.length && length < b.length && a[length] === b[length]) {
    length++;
  }

  // "190" to "195" is a change of the number, not of its last digit
  if (isWord(a[length]) || isWord(b[length])) {
    while (length > 0 && isWord(a[length - 1])) {
      length--;
    }
  }

  return length;
}

/** The end of a text, from the start of a word if it has spaces. */
function contextBefore(chars: string[]) {
  if (chars.length <= CONTEXT_LENGTH) {
    return chars.join("");
  }

  const context = chars.slice(-CONTEXT_LENGTH);
  const wordStart = context.indexOf(" ") + 1;

  return `...${context.slice(wordStart < CONTEXT_LENGTH ? wordStart : 0).join("")}`;
}

/** The start of a text, up to the end of a word if it has spaces. */
function contextAfter(chars: string[]) {
  if (chars.length <= CONTEXT_LENGTH) {
    return chars.join("");
  }

  const context = chars.slice(0, CONTEXT_LENGTH);
  const wordEnd = context.lastIndexOf(" ");

  return `${context.slice(0, wordEnd > 0 ? wordEnd : undefined).join("")}...`;
}

function excerpt(chars: string[], start: number, end: number): Excerpt {
  const changed = chars.slice(start, chars.length - end);

  const shown =
    changed.length > MAX_CHANGED_LENGTH
      ? `${changed.slice(0, MAX_CHANGED_LENGTH).join("")}...`
      : changed.join("");

  return {
    before: showInvisible(contextBefore(chars.slice(0, start))),
    changed: showEdgeSpaces(showInvisible(shown), start === 0, end === 0),
    after: showInvisible(contextAfter(chars.slice(chars.length - end))),
  };
}

export function excerptText({ before, changed, after }: Excerpt) {
  return `${before}${changed}${after}`;
}

/** Cuts both values down to what differs, with whitespace made visible. */
export function describeDiff({ field, from, to }: FieldDiff): DescribedDiff {
  const left = [
    ...formatValue(from),
  ];

  const right = [
    ...formatValue(to),
  ];

  const start = commonLength(left, right);

  const end = commonLength(
    left.slice(start).reverse(),
    right.slice(start).reverse(),
  );

  const described = {
    from: excerpt(left, start, end),
    to: excerpt(right, start, end),
  };

  return {
    field,
    ...described,
    isShort:
      excerptText(described.from).length + excerptText(described.to).length <=
      ONE_LINE_LENGTH,
  };
}
