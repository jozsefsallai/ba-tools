import type { LayoutStudent } from "@/lib/data/layout-students";

export const VARIANT_RE = /\(.+\)/g;

export function getVariantShorthand(variant: string) {
  const normalizedVariant = variant.trim().toLowerCase();

  switch (normalizedVariant) {
    case "swimsuit":
      return "S";
    case "cycling":
      return "C";
    case "casual":
      return "C";
    case "bunny":
    case "bunny girl":
      return "B";
    case "hot spring":
      return "O";
    case "new year":
      return "NY";
    case "cheer squad":
      return "C";
    case "track":
      return "T";
    case "christmas":
      return "X";
    case "maid":
      return "M";
    case "camp":
      return "C";
    case "dress":
      return "D";
    case "guide":
      return "G";
    case "band":
      return "B";
    case "armed":
      return "A";
    case "qipao":
      return "Q";
    case "pop idol":
      return "I";
    case "pajamas":
      return "PJ";
    case "school":
      return "U";
    case "part-time job":
    case "parttimer":
    case "part-timer":
      return "PT";
    default:
      return variant
        .split(" ")
        .map((w) => w[0].toUpperCase())
        .join("");
  }
}

export function getShorthand(student: LayoutStudent) {
  if (student.id === "shun_small") {
    return "Shunny";
  }

  if (student.id === "hatsune_miku") {
    return "Miku";
  }

  if (student.id === "misaka_mikoto") {
    return "Misaka";
  }

  if (student.id === "shokuhou_misaki") {
    return "Shokuhou";
  }

  if (student.id === "saten_ruiko") {
    return "Saten";
  }

  if (student.id === "shiroko_terror") {
    return "Kuroko";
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

const MODE_DEV_NAME_RE = /^(CH\d+)_\d+$/;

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
