import {
  parseSkillEffectConditions,
  SKILL_EFFECT_FILTER_CATEGORIES,
  SKILL_SLOTS,
  type SkillEffectAlternative,
  type SkillEffectCondition,
  type SkillEffectFilterOption,
} from "@/lib/skills/skill-effect-filter";
import { SKILL_TARGETS } from "@/lib/skills/skill-targets";

// The Students page's links hold skill effect conditions as 3-character codes,
// because effect ids are long. Conditions are separated by ".", alternatives by
// "-". An alternative is a header code, then one code per effect:
//
// - The header is a bit set: whole categories, then slots, then targets, in the
//   order of the arrays below. Changing their order or length breaks the links
//   people have already shared.
// - An effect's code comes from the game's own hash of it, so new effects need
//   no list of numbers here. No two of the game's effects have the same code so
//   far; loading the effects logs a warning if that changes.
const CODE_ALPHABET =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

const CODE_LENGTH = 3;
const CODE_COUNT = CODE_ALPHABET.length ** CODE_LENGTH;

const HEADER_FLAGS: readonly string[] = [
  ...SKILL_EFFECT_FILTER_CATEGORIES,
  ...SKILL_SLOTS,
  ...SKILL_TARGETS,
];

const HEADER_COUNT = 2 ** HEADER_FLAGS.length;

const CONDITION_SEPARATOR = ".";
const ALTERNATIVE_SEPARATOR = "-";

// A few characters can stand for every effect there is, so a made-up link could
// otherwise expand into more than the page can handle.
const MAX_ALTERNATIVES = 100;

function toCode(value: number): string {
  let code = "";
  let rest = value;

  for (let i = 0; i < CODE_LENGTH; i++) {
    code = CODE_ALPHABET[rest % CODE_ALPHABET.length] + code;
    rest = Math.floor(rest / CODE_ALPHABET.length);
  }

  return code;
}

function fromCode(code: string): number | null {
  const isValid =
    code.length === CODE_LENGTH &&
    [
      ...code,
    ].every((char) => CODE_ALPHABET.includes(char));

  if (!isValid) {
    return null;
  }

  return [
    ...code,
  ].reduce(
    (value, char) => value * CODE_ALPHABET.length + CODE_ALPHABET.indexOf(char),
    0,
  );
}

/** An effect's code, from its hash (a 32-bit number as a decimal string). */
export function getSkillEffectLinkCode(hash: string): string {
  return toCode(Number(hash) % CODE_COUNT);
}

function findWholeCategories(
  effects: Set<string>,
  options: SkillEffectFilterOption[],
) {
  return SKILL_EFFECT_FILTER_CATEGORIES.filter((category) => {
    const members = options.filter((option) => option.category === category);

    // A category's only effect is linked by itself, so that the link stays the
    // same when the category gets more. Damage isn't an effect and has no code.
    return (
      (members.length > 1 || category === "Damage") &&
      members.length > 0 &&
      members.every((option) => effects.has(option.id))
    );
  });
}

function formatAlternative(
  { effects, slots, targets }: SkillEffectAlternative,
  options: SkillEffectFilterOption[],
): string {
  const picked = new Set(effects);

  const categories = findWholeCategories(picked, options);

  const flags: string[] = [
    ...categories,
    ...slots,
    ...targets,
  ];

  const header = HEADER_FLAGS.reduce(
    (bits, flag, index) => (flags.includes(flag) ? bits | (1 << index) : bits),
    0,
  );

  const codes = options
    .filter(
      (option) =>
        picked.has(option.id) && !categories.includes(option.category),
    )
    .map((option) => option.linkCode);

  return toCode(header) + codes.join("");
}

export function formatSkillEffectLink(
  conditions: SkillEffectCondition[],
  options: Map<string, SkillEffectFilterOption>,
): string {
  const allOptions = [
    ...options.values(),
  ];

  return conditions
    .map((condition) =>
      condition
        .map((alternative) => formatAlternative(alternative, allOptions))
        .join(ALTERNATIVE_SEPARATOR),
    )
    .join(CONDITION_SEPARATOR);
}

/** Effect ids by code. Of effects with the same code, the most used one wins. */
function indexByCode(options: Map<string, SkillEffectFilterOption>) {
  const idsByCode = new Map<string, string>();

  for (const { id, linkCode } of options.values()) {
    if (linkCode && !idsByCode.has(linkCode)) {
      idsByCode.set(linkCode, id);
    }
  }

  return idsByCode;
}

/**
 * The alternative in the readable format of `parseSkillEffectConditions`, or
 * nothing if its header is invalid.
 */
function expandAlternative(
  value: string,
  idsByCode: Map<string, string>,
): string {
  const header = fromCode(value.slice(0, CODE_LENGTH));

  if (header === null || header >= HEADER_COUNT) {
    return "";
  }

  const flags = HEADER_FLAGS.filter((_, index) => header & (1 << index));

  const effects = flags.filter((flag) =>
    (SKILL_EFFECT_FILTER_CATEGORIES as string[]).includes(flag),
  );

  for (let i = CODE_LENGTH; i < value.length; i += CODE_LENGTH) {
    const id = idsByCode.get(value.slice(i, i + CODE_LENGTH));

    if (id) {
      effects.push(id);
    }
  }

  return [
    effects.join("~"),
    SKILL_SLOTS.filter((slot) => flags.includes(slot)).join("-"),
    SKILL_TARGETS.filter((target) => flags.includes(target)).join("-"),
  ].join(".");
}

export function parseSkillEffectLink(
  value: string,
  options: Map<string, SkillEffectFilterOption>,
): SkillEffectCondition[] {
  const conditions = value
    .split(CONDITION_SEPARATOR)
    .map((condition) => condition.split(ALTERNATIVE_SEPARATOR));

  if (conditions.flat().length > MAX_ALTERNATIVES) {
    return [];
  }

  const idsByCode = indexByCode(options);

  const readable = conditions
    .map((alternatives) =>
      alternatives
        .map((alternative) => expandAlternative(alternative, idsByCode))
        .join("|"),
    )
    .join(",");

  return parseSkillEffectConditions(readable, options);
}
