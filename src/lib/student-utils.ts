import type { LayoutStudent } from "@/lib/data/layout-students";

export const VARIANT_RE = /\(.+\)/g;

// Hoshino (Battle)'s second mode, which rosters leave out
export const ROSTER_EXCLUDED_DEV_NAME = "CH0258_02";

const MODE_DEV_NAME_RE = /^(CH\d+)_\d+$/;

const VARIANT_SHORTHANDS: Record<string, string> = {
  swimsuit: "S",
  cycling: "C",
  casual: "C",
  bunny: "B",
  "bunny girl": "B",
  "hot spring": "O",
  "new year": "NY",
  "cheer squad": "C",
  track: "T",
  christmas: "X",
  maid: "M",
  camp: "C",
  dress: "D",
  guide: "G",
  band: "B",
  armed: "A",
  qipao: "Q",
  "pop idol": "I",
  pajamas: "PJ",
  school: "U",
  "part-time job": "PT",
  parttimer: "PT",
  "part-timer": "PT",
};

// Names players use for students the variant shorthand doesn't fit.
const SHORTHAND_OVERRIDES: Record<string, string> = {
  shun_small: "Shunny",
  hatsune_miku: "Miku",
  misaka_mikoto: "Misaka",
  shokuhou_misaki: "Shokuhou",
  saten_ruiko: "Saten",
  shiroko_terror: "Kuroko",
};

export function getVariantShorthand(variant: string) {
  const key = variant.trim().toLowerCase();

  if (Object.hasOwn(VARIANT_SHORTHANDS, key)) {
    return VARIANT_SHORTHANDS[key];
  }

  return variant
    .split(" ")
    .map((w) => w[0].toUpperCase())
    .join("");
}

export function getShorthand(student: LayoutStudent) {
  if (Object.hasOwn(SHORTHAND_OVERRIDES, student.id)) {
    return SHORTHAND_OVERRIDES[student.id];
  }

  if (student.id.startsWith("hoshino_battle")) {
    return "B.Hoshino";
  }

  if (!student.baseVariantId) {
    return student.name;
  }

  const variantMatch = student.name.match(VARIANT_RE);

  if (!variantMatch) {
    return student.name;
  }

  const variant = variantMatch[0].slice(1, -1).trim();
  const shorthand = getVariantShorthand(variant);

  return `${shorthand}.${student.name.replace(VARIANT_RE, "").trim()}`;
}

export function getBaseStudentId({
  id,
  baseVariantId,
}: Pick<LayoutStudent, "id" | "baseVariantId">) {
  return baseVariantId ?? id;
}

export function getStudentModes<T extends Pick<LayoutStudent, "devName">>(
  student: T,
  students: T[],
): T[] {
  const character = student.devName.match(MODE_DEV_NAME_RE)?.[1];

  if (!character) {
    return [];
  }

  const modes = students
    .filter(
      (candidate) =>
        candidate.devName.match(MODE_DEV_NAME_RE)?.[1] === character,
    )
    .sort((a, b) => a.devName.localeCompare(b.devName));

  return modes.length > 1 ? modes : [];
}

export function getStudentModeAliases(
  students: Pick<LayoutStudent, "id" | "devName">[],
) {
  const firstModes = new Map<string, Pick<LayoutStudent, "id" | "devName">>();

  for (const student of students) {
    const character = student.devName.match(MODE_DEV_NAME_RE)?.[1];
    const first = character && firstModes.get(character);

    if (character && (!first || student.devName < first.devName)) {
      firstModes.set(character, student);
    }
  }

  const aliases = new Map<string, string>();

  for (const student of students) {
    const character = student.devName.match(MODE_DEV_NAME_RE)?.[1];
    const first = character && firstModes.get(character);

    if (first && first.id !== student.id) {
      aliases.set(student.id, first.id);
    }
  }

  return aliases;
}

export function getStudentModeLabels(
  modes: Pick<LayoutStudent, "name">[],
): string[] {
  if (modes.length === 0) {
    return [];
  }

  const words = modes.map((mode) => mode.name.split(" "));

  let shared = 0;

  while (
    words.every(
      (modeWords) =>
        shared < modeWords.length - 1 && modeWords[shared] === words[0][shared],
    )
  ) {
    shared++;
  }

  return words.map((modeWords) => modeWords.slice(shared).join(" "));
}
