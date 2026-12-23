import type {
  StudentVoiceLine,
  StudentVoiceManifest,
  VoiceTranscript,
} from "@/lib/game-data/contract";
import type { LobbyTextLanguage } from "@/lib/memorial-lobby/voice";

export const VOICE_LINE_CATEGORIES = [
  "lobby",
  "seasonal",
  "memorialLobby",
  "momoCall",
  "growth",
  "cafe",
  "battle",
  "events",
  "other",
] as const;

const LINE_KINDS = [
  {
    pattern: /^UITitle_Idle/,
    kind: "title",
    name: /^title$/,
    category: "lobby",
  },
  {
    pattern: /^UILobby\d*_Enter\d+$/,
    kind: "login",
    name: /^login_/,
    category: "lobby",
  },
  {
    pattern: /^UILobby\d*_Idle\d+$/,
    kind: "lobby",
    name: /^lobby_/,
    category: "lobby",
  },
  {
    pattern: /^Cafe_/,
    kind: "cafe",
    name: /^cafe_/,
    category: "cafe",
  },
  {
    pattern: /^CharacterGet_/,
    kind: "recruitment",
    name: /^gachaget/,
    category: "growth",
  },
  {
    pattern: /^Growup_/,
    kind: "growth",
    name: /^growup_/,
    category: "growth",
  },
  {
    pattern: /^Relationship_Up/,
    kind: "bondRankUp",
    name: /^relationship_up_/,
    category: "growth",
  },
  {
    pattern: /^WeaponGet_/,
    kind: "exclusiveWeapon",
    name: /^exweapon_get/,
    category: "growth",
  },
  {
    pattern: /^Formation_In/,
    kind: "formation",
    name: /^formation_in_/,
    category: "battle",
  },
  {
    pattern: /^Formation_Select/,
    kind: "formationSelect",
    name: /^formation_select/,
    category: "battle",
  },
  {
    pattern: /^Battle_In/,
    kind: "battleStart",
    name: /^battle_in_/,
    category: "battle",
  },
  {
    pattern: /^Battle_Move/,
    kind: "move",
    name: /^battle_move_/,
    category: "battle",
  },
  {
    pattern: /^Battle_Covered/,
    kind: "cover",
    name: /^battle_covered_/,
    category: "battle",
  },
  {
    pattern: /^Battle_Defense/,
    kind: "evasion",
    name: /^battle_defense_/,
    category: "battle",
  },
  {
    pattern: /^Battle_TacticalAction/,
    kind: "tacticalAction",
    name: /^battle_tacticalaction_/,
    category: "battle",
  },
  {
    pattern: /^ExSkill_Level/,
    kind: "exSkill",
    name: /^exskill_level_/,
    category: "battle",
  },
  {
    pattern: /^ExSkill/,
    kind: "exSkillAnimation",
    name: /^exskill_/,
    category: "battle",
  },
  {
    pattern: /^Common(TSA)?Skill/,
    kind: "basicSkill",
    name: /^commonskill/,
    category: "battle",
  },
  {
    pattern: /^Formchange/,
    kind: "formChange",
    name: /^formchange/,
    category: "battle",
  },
  {
    pattern: /^Battle_Buffed/,
    kind: "buffed",
    name: /^battle_buffed_/,
    category: "battle",
  },
  {
    pattern: /^Battle_BuffSelf/,
    kind: "selfBuff",
    name: /^battle_buffself_/,
    category: "battle",
  },
  {
    pattern: /^Battle_Recovery/,
    kind: "healed",
    name: /^battle_recovery_/,
    category: "battle",
  },
  {
    pattern: /^Battle_Damage/,
    kind: "damaged",
    name: /^battle_damage_/,
    category: "battle",
  },
  {
    pattern: /^Battle_Shout/,
    kind: "shout",
    name: /^battle_shout_/,
    category: "battle",
  },
  {
    pattern: /^Battle_Retire/,
    kind: "retreat",
    name: /^battle_retire/,
    category: "battle",
  },
  {
    pattern: /^Summon_Retreat/,
    kind: "summonRetreat",
    category: "battle",
  },
  {
    pattern: /^Battle_Victory/,
    kind: "victory",
    name: /^battle_victory_/,
    category: "battle",
  },
  {
    pattern: /^Tactic_In/,
    kind: "mapEntry",
    name: /^tactic_in_/,
    category: "battle",
  },
  {
    pattern: /^Tactic_Victory/,
    kind: "mapVictory",
    name: /^tactic_victory_/,
    category: "battle",
  },
  {
    pattern: /^Tactic_Defeat/,
    kind: "mapDefeat",
    name: /^tactic_defeat_/,
    category: "battle",
  },
  {
    pattern: /^UI(Mini)?Event\w*?Lobby_/,
    kind: "eventLobby",
    name: /^event(lobby|login)_/,
    category: "events",
  },
  {
    pattern: /^UI(Mini)?Event\w*?Shop_/i,
    kind: "eventShop",
    name: /^(eventshop|boxshop|cardshop)_/,
    category: "events",
  },
  {
    pattern: /^UI(Mini)?Event\w*?Mission_/,
    kind: "eventMissions",
    name: /^eventmission_/,
    category: "events",
  },
  {
    pattern: /^UIEventTreasure_/,
    kind: "eventTreasure",
    name: /^eventtreasure/,
    category: "events",
  },
  {
    pattern: /^ClueSearch/,
    kind: "clueHunt",
    category: "events",
  },
  {
    pattern: /^UISpecialOperationLobby_/,
    kind: "specialOperation",
    category: "events",
  },
  {
    name: /^(minigame|cardgame|dicerace|concentration)(_|$)/,
    kind: "eventMinigame",
    category: "events",
  },
  {
    pattern: /^(UI(Mini)?Event|UISpecialOperation|ClueSearch)/,
    kind: null,
    category: "events",
  },
] as const satisfies readonly LineKindRule[];

const SEASONAL_KINDS: Record<string, VoiceLineKind> = {
  UILobby_Idle200: "birthday",
  UILobby_Enter100: "senseiBirthday",
  UILobby_Enter300: "newYear",
  UILobby_Enter400: "christmas",
  UILobby_Enter500: "halloween",
};

const SEASONAL_ORDER: VoiceLineKind[] = [
  "birthday",
  "senseiBirthday",
  "newYear",
  "christmas",
  "halloween",
];

const UNGROUPED_CATEGORIES: [
  RegExp,
  VoiceLineCategory,
][] = [
  [
    /_cafe_/,
    "cafe",
  ],
  [
    /_(battle|tactic)_|_tsa_/,
    "battle",
  ],
  [
    /event|minigame|cardgame|dicerace|concentration|carrier|omikuji|boxshop/,
    "events",
  ],
];

const MEMORIAL_LOBBY_LINE_RE = /_memoriallobby_/;

const INTRO_LINE_RE = /_memoriallobby_0(_|$)/;

// A MomoCall is split into numbered files (`hoshino_voicemail_normal_1_01`).
const MOMO_CALL_LINE_RE = /_voicemail_((normal|relationship)_\d+)_\d+$/;

const MOMO_CALL_KINDS: VoiceLineKind[] = [
  "momoCall",
  "relationshipMomoCall",
];

const FORM_CHANGE_PREFIX_RE = /^Formchange[^_]*(_ShunSmall|_Shun)?_(?=.)/;

const FORM_CHANGE_SUFFIX_RE = /_(ShunSmall|Shun)$/;

// The student (`aru_`, `ch0070_`) and form (`s2_`) a file name starts with.
const FILE_PREFIX_RE = /^[a-z0-9]+_(s\d+_)?/;

// Shun's lobby as a child has its own seasonal lines (`UILobby2_Idle200`).
const LOBBY_NUMBER_RE = /^UILobby\d+_/;

const USERNAME_RE = /\[USERNAME\]/g;

const SENSEI: Record<LobbyTextLanguage, string> = {
  en: "Sensei",
  jp: "先生",
};

export type VoiceLineCategory = (typeof VOICE_LINE_CATEGORIES)[number];

export type VoiceLineKind =
  | NonNullable<(typeof LINE_KINDS)[number]["kind"]>
  | "birthday"
  | "senseiBirthday"
  | "newYear"
  | "christmas"
  | "halloween"
  | "intro"
  | "talk"
  | "momoCall"
  | "relationshipMomoCall";

type LineKindRule = {
  pattern?: RegExp;
  /** Matched against the file name, without the student, when no table names the line. */
  name?: RegExp;
  kind: string | null;
  category: VoiceLineCategory;
};

export type VoiceLineEntry = {
  key: string;
  kind: VoiceLineKind | null;
  index: number | null;
  lines: StudentVoiceLine[];
  captions: VoiceTranscript[];
};

export type VoiceLineGroup = {
  category: VoiceLineCategory;
  entries: VoiceLineEntry[];
};

type SortableEntry = Omit<VoiceLineEntry, "index"> & {
  category: VoiceLineCategory;
  order: number;
};

function ruleKind(order: number) {
  if (order === -1) {
    return null;
  }

  const { kind, category } = LINE_KINDS[order];

  return {
    kind,
    category,
    order,
  };
}

function ungroupedKind(name: string) {
  const short = name.replace(FILE_PREFIX_RE, "");
  const rules: readonly LineKindRule[] = LINE_KINDS;

  const named = ruleKind(rules.findIndex((rule) => rule.name?.test(short)));

  if (named) {
    return named;
  }

  return {
    kind: null,
    category:
      UNGROUPED_CATEGORIES.find(([pattern]) => pattern.test(name))?.[1] ??
      "other",
    order: LINE_KINDS.length,
  };
}

function lineKind(line: StudentVoiceLine): {
  kind: VoiceLineKind | null;
  category: VoiceLineCategory;
  order: number;
} {
  if (!line.group) {
    return ungroupedKind(line.name);
  }

  const seasonal =
    SEASONAL_KINDS[line.group.replace(LOBBY_NUMBER_RE, "UILobby_")];

  if (seasonal) {
    return {
      kind: seasonal,
      category: "seasonal",
      order: SEASONAL_ORDER.indexOf(seasonal),
    };
  }

  const base = line.group
    .replace(FORM_CHANGE_PREFIX_RE, "")
    .replace(FORM_CHANGE_SUFFIX_RE, "");

  const rules: readonly LineKindRule[] = LINE_KINDS;

  return (
    ruleKind(rules.findIndex((rule) => rule.pattern?.test(base))) ?? {
      kind: null,
      category: "other",
      order: LINE_KINDS.length,
    }
  );
}

function memorialLobbyEntries(
  manifest: StudentVoiceManifest,
  memorialLines: StudentVoiceLine[],
): SortableEntry[] {
  const byName = new Map(
    manifest.lines.map((line) => [
      line.name,
      line,
    ]),
  );
  const inTalks = new Set(manifest.talks.flatMap((talk) => talk.lines));

  const intro = memorialLines
    .filter((line) => INTRO_LINE_RE.test(line.name))
    .map((line, idx) => ({
      key: line.name,
      kind: "intro" as const,
      lines: [
        line,
      ],
      captions: line.transcript
        ? [
            line.transcript,
          ]
        : [],
      category: "memorialLobby" as const,
      order: idx,
    }));

  const talks = manifest.talks.map((talk) => ({
    key: `talk-${talk.group}`,
    kind: "talk" as const,
    lines: talk.lines.flatMap((name) => byName.get(name) ?? []),
    captions: talk.subtitles.map((subtitle) => subtitle.text),
    category: "memorialLobby" as const,
    order: intro.length + talk.group,
  }));

  const rest = memorialLines
    .filter((line) => !INTRO_LINE_RE.test(line.name) && !inTalks.has(line.name))
    .map((line) => ({
      key: line.name,
      kind: null,
      lines: [
        line,
      ],
      captions: line.transcript
        ? [
            line.transcript,
          ]
        : [],
      category: "memorialLobby" as const,
      order: Number.MAX_SAFE_INTEGER,
    }));

  return [
    ...intro,
    ...talks,
    ...rest,
  ];
}

function momoCallEntries(callLines: StudentVoiceLine[]): SortableEntry[] {
  const calls = new Map<string, StudentVoiceLine[]>();

  for (const line of callLines) {
    const call = MOMO_CALL_LINE_RE.exec(line.name)?.[1];

    if (call) {
      calls.set(call, [
        ...(calls.get(call) ?? []),
        line,
      ]);
    }
  }

  return [
    ...calls,
  ].map(([call, lines]) => {
    const kind = call.startsWith("relationship")
      ? "relationshipMomoCall"
      : "momoCall";

    const sorted = lines.toSorted((a, b) => compareNames(a.name, b.name));

    return {
      key: `momocall-${call}`,
      kind,
      lines: sorted,
      captions: sorted.flatMap((line) => line.transcript ?? []),
      category: "momoCall",
      order: MOMO_CALL_KINDS.indexOf(kind),
    };
  });
}

function compareNames(a: string, b: string) {
  return a.localeCompare(b, "en", {
    numeric: true,
  });
}

function compareEntries(a: SortableEntry, b: SortableEntry) {
  return a.order - b.order || compareNames(a.key, b.key);
}

function numberEntries(entries: SortableEntry[]): VoiceLineEntry[] {
  const totals = new Map<VoiceLineKind, number>();

  for (const { kind } of entries) {
    if (kind) {
      totals.set(kind, (totals.get(kind) ?? 0) + 1);
    }
  }

  const counts = new Map<VoiceLineKind, number>();

  return entries.map(({ key, kind, lines, captions }) => {
    const index = kind ? (counts.get(kind) ?? 0) + 1 : 0;

    if (kind) {
      counts.set(kind, index);
    }

    return {
      key,
      kind,
      index: kind && (totals.get(kind) ?? 0) > 1 ? index : null,
      lines,
      captions,
    };
  });
}

export function groupVoiceLines(
  manifest: StudentVoiceManifest,
): VoiceLineGroup[] {
  const memorialLines = manifest.lines.filter(
    (line) => line.talk !== undefined || MEMORIAL_LOBBY_LINE_RE.test(line.name),
  );

  const memorialNames = new Set(memorialLines.map((line) => line.name));

  const callLines = manifest.lines.filter((line) =>
    MOMO_CALL_LINE_RE.test(line.name),
  );

  const callNames = new Set(callLines.map((line) => line.name));

  const entries: SortableEntry[] = [
    ...manifest.lines
      .filter(
        (line) => !memorialNames.has(line.name) && !callNames.has(line.name),
      )
      .map((line) => ({
        key: line.name,
        lines: [
          line,
        ],
        captions: line.transcript
          ? [
              line.transcript,
            ]
          : [],
        ...lineKind(line),
      })),
    ...memorialLobbyEntries(manifest, memorialLines),
    ...momoCallEntries(callLines),
  ];

  return VOICE_LINE_CATEGORIES.map((category) => ({
    category,
    entries: numberEntries(
      entries
        .filter((entry) => entry.category === category)
        .sort(compareEntries),
    ),
  })).filter((group) => group.entries.length > 0);
}

export function captionText(
  caption: VoiceTranscript,
  language: LobbyTextLanguage,
): {
  text: string;
  language: LobbyTextLanguage;
} | null {
  const textLanguage = caption[language] ? language : "jp";
  const text = caption[textLanguage];

  if (!text) {
    return null;
  }

  return {
    text: text.replace(USERNAME_RE, SENSEI[textLanguage]),
    language: textLanguage,
  };
}
