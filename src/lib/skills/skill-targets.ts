export const SKILL_TARGETS = [
  "Self",
  "Single",
  "Area",
  "Special",
  "Striker",
] as const;

// Skill descriptions don't say whom their effects reach, so it's read from the
// Japanese text, where the target comes before the effect: 「味方全体の攻撃力を
// 増加」. Clauses are split by line breaks and "/"; one starting with さらに
// ("additionally") reaches back into the clause before it for its target.

// Damage is "...分のダメージ" (damage of N% of ATK), but not ダメージ量, 率, 抵抗 or
// 上限, which are stats an effect changes.
const DAMAGE = /分の(?:[^、/\n]|\{\/[es]\})*?ダメージ(?!量|率|抵抗|上限)/g;

// Phrases naming whom an effect reaches. The one ending nearest the effect
// wins; on a tie the longer phrase, then the one listed first.
const ALLY_PATTERNS: Pattern[] = [
  {
    regex: /自身とスペシャル生徒/g,
    targets: () => [
      "Self",
      "Area",
      "Special",
    ],
  },
  {
    regex: /スペシャル生徒を除く味方(?:\d+人)?/g,
    targets: () => [
      "Area",
      "Striker",
    ],
  },
  {
    regex: /(?:味方)?スペシャル生徒/g,
    targets: () => [
      "Area",
      "Special",
    ],
  },
  {
    // ストライカーの味方, ストライカーかつアタッカーの味方, 重装甲のストライカーの味方
    regex: /ストライカー[^、/\n味]{0,10}味方(?:\d+人)?/g,
    targets: () => [
      "Area",
      "Striker",
    ],
  },
  {
    regex: /味方1人と自身/g,
    targets: () => [
      "Single",
      "Self",
    ],
  },
  {
    regex: /味方(\d+)人/g,
    targets: (m) => countTarget(m[1]),
  },
  {
    regex: /味方|仲間/g,
    targets: () => [
      "Area",
    ],
  },
  {
    regex: /自身(?!を除く)/g,
    targets: () => [
      "Self",
    ],
  },
];

const ENEMY_PATTERNS: Pattern[] = [
  {
    regex: /範囲内の敵|敵全体|全ての敵|敵全員/g,
    targets: () => [
      "Area",
    ],
  },
  {
    regex: /敵(\d+)人/g,
    targets: (m) => countTarget(m[1]),
  },
  {
    regex: /敵(?!の\{s:)/g,
    targets: () => [
      "Single",
    ],
  },
];

export type SkillTarget = (typeof SKILL_TARGETS)[number];

export type SkillTextEffect = {
  id: string;
  side: "ally" | "enemy";
  jpName: string | null;
};

export type SkillTextTargets = {
  effects: Map<string, Set<SkillTarget> | null>;
  damage: Set<SkillTarget> | null;
};

type Pattern = {
  regex: RegExp;
  targets: (match: RegExpExecArray) => SkillTarget[];
};

type PatternMatch = {
  start: number;
  end: number;
  priority: number;
  targets: SkillTarget[];
};

/** 味方1人 or 敵1人 is a single target, two or more an area. */
function countTarget(count: string | undefined): SkillTarget[] {
  return count && Number(count) > 1
    ? [
        "Area",
      ]
    : [
        "Single",
      ];
}

/** Drops parenthesized notes, nested ones included. */
function stripNotes(text: string): string {
  let previous: string;
  let result = text;

  do {
    previous = result;
    result = result.replace(/（[^（）]*）|\([^()]*\)/g, "");
  } while (result !== previous);

  return result;
}

/** The newline or "/" ending the clause before `position` (not `{/e}`'s). */
function lineBoundaryBefore(text: string, position: number): number {
  for (let i = position - 1; i >= 0; i--) {
    if (text[i] === "\n" || (text[i] === "/" && text[i - 1] !== "{")) {
      return i;
    }
  }

  return -1;
}

/** Where the clause at `position` starts, reaching back over さらに clauses. */
function chainStart(text: string, position: number): number {
  let start = position;

  while (true) {
    const boundary = lineBoundaryBefore(text, start);

    if (boundary < 0) {
      return 0;
    }

    const line = text.slice(boundary + 1, position).trimStart();

    if (!line.startsWith("さらに") || boundary === 0) {
      return boundary + 1;
    }

    start = boundary;
  }
}

function lastTarget(
  text: string,
  from: number,
  to: number,
  patterns: Pattern[],
): SkillTarget[] | null {
  const window = text.slice(from, to);

  let best: PatternMatch | null = null;

  for (const [priority, pattern] of patterns.entries()) {
    pattern.regex.lastIndex = 0;

    for (
      let match = pattern.regex.exec(window);
      match;
      match = pattern.regex.exec(window)
    ) {
      const start = match.index;
      const end = start + match[0].length;

      if (
        !best ||
        end > best.end ||
        (end === best.end &&
          (start < best.start ||
            (start === best.start && priority < best.priority)))
      ) {
        best = {
          start,
          end,
          priority,
          targets: pattern.targets(match),
        };
      }
    }
  }

  return best?.targets ?? null;
}

// An ally effect with no target in its clause is the student's own; an enemy
// one takes the last enemy named anywhere before it, else a single enemy.
function targetsAt(
  text: string,
  position: number,
  side: SkillTextEffect["side"],
): Set<SkillTarget> {
  const start = chainStart(text, position);

  if (side === "ally") {
    return new Set(
      lastTarget(text, start, position, ALLY_PATTERNS) ?? [
        "Self",
      ],
    );
  }

  return new Set(
    lastTarget(text, start, position, ENEMY_PATTERNS) ??
      lastTarget(text, 0, position, ENEMY_PATTERNS) ?? [
        "Single",
      ],
  );
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Where the description mentions the effect: its `{e:...}` tag, else for stat
 * changes the `{s:Stat}...{/s}を` it changes, for healing 分の回復, else its
 * Japanese name without the 増加/減少/... ending.
 */
function effectPositions(text: string, effect: SkillTextEffect): number[] {
  const tag = `{e:${effect.id}}`;

  const tagged = [
    ...text.matchAll(new RegExp(escapeRegExp(tag), "g")),
  ].map((m) => m.index);

  if (tagged.length > 0) {
    return tagged;
  }

  const stat =
    /^(?:Buff|Debuff)_StatChange_([A-Za-z]+?)(?:2(?:In|De)crease)?$/.exec(
      effect.id,
    )?.[1];

  if (stat) {
    const positions = [
      ...text.matchAll(new RegExp(`\\{s:${stat}\\}[^{]*\\{/s\\}を`, "g")),
    ].map((m) => m.index);

    if (positions.length > 0) {
      return positions;
    }
  }

  if (effect.id === "0x46c85306" || effect.jpName === "回復") {
    return [
      ...text.matchAll(/分の回復/g),
    ].map((m) => m.index);
  }

  const name = effect.jpName?.replace(/(増加|減少|加算|獲得|解除|付与)$/, "");

  if (name && name.length >= 2) {
    const index = text.indexOf(name);

    if (index >= 0) {
      return [
        index,
      ];
    }
  }

  return [];
}

export function analyzeSkillTargets(
  template: string,
  effects: SkillTextEffect[],
): SkillTextTargets {
  const text = stripNotes(template);

  const result: SkillTextTargets = {
    effects: new Map(),
    damage: null,
  };

  for (const effect of effects) {
    const positions = effectPositions(text, effect);

    if (positions.length === 0) {
      result.effects.set(effect.id, null);
      continue;
    }

    const targets = new Set<SkillTarget>();

    for (const position of positions) {
      for (const target of targetsAt(text, position, effect.side)) {
        targets.add(target);
      }
    }

    result.effects.set(effect.id, targets);
  }

  for (const match of text.matchAll(DAMAGE)) {
    result.damage ??= new Set();

    for (const target of targetsAt(text, match.index, "enemy")) {
      result.damage.add(target);
    }
  }

  return result;
}
