import { localizeTable } from "@/lib/aronabot-localize-table";
import { db } from "@/lib/db";
import {
  saveBondStories,
  toBondStoryRow,
} from "@/lib/game-data/bond-stories.server";
import type {
  CafePiece,
  ExtractBondStoriesResult,
  ExtractEngraveResult,
  ExtractStudentSkillsResult,
  GiftData,
} from "@/lib/game-data/contract";
import {
  saveEngrave,
  toEngraveStepRow,
  toStudentEngraveRow,
} from "@/lib/game-data/engrave.server";
import {
  saveFurniture,
  toFurnitureRows,
} from "@/lib/game-data/furniture.server";
import {
  saveGameItems,
  toGameItemRow,
} from "@/lib/game-data/game-items.server";
import {
  type FavorGifts,
  saveFavorGifts,
  saveGift,
  sortGiftsByPreference,
  toGiftRow,
} from "@/lib/game-data/gifts.server";
import { saveMissions } from "@/lib/game-data/missions.server";
import { requireGlobal } from "@/lib/game-data/require-global";
import { SPRITE_VARIANT_OVERRIDES } from "@/lib/game-data/sprite-variants";
import { buildStoryRecords } from "@/lib/game-data/story-chunks";
import {
  diffStoryIndex,
  syncStoryIndex,
} from "@/lib/game-data/story-index.server";
import {
  saveStudentSkills,
  toEffectRow,
  toSkillRow,
} from "@/lib/game-data/student-skills.server";
import {
  saveUpcomingContent,
  toUpcomingRows,
} from "@/lib/game-data/upcoming-content.server";
import { createPublishedReader } from "@/lib/game-data/upload-assets.server";
import { missionLabel } from "@/lib/missions/labels";
import { syncAudioAssets } from "../audio-assets";
import { syncImageAssets } from "../image-assets";
import {
  CAFE_DIR,
  readPublishedCafe,
  readPublishedStudentModels,
  STUDENT_MODELS_DIR,
  uploadModels,
} from "../model-assets";
import {
  diffRow,
  diffRows,
  fullSyncReason,
  type RowChange,
  releasedOn,
  serversOf,
  studentLabel,
} from "./diff";
import { countKinds } from "./report";
import type {
  ApplyResult,
  FullSync,
  GameServer,
  UpdateChange,
  UpdateContext,
  UpdatePlan,
  UpdateStep,
  UpdateStudent,
} from "./types";

const GLOBAL_NAME_FIELDS = [
  "name",
  "nameTW",
  "nameTH",
];

const GLOBAL_GIFT_FIELDS = [
  "name",
  "description",
];

const GLOBAL_TITLE_FIELDS = [
  "title",
  "titleTW",
  "titleTH",
  "isReleasedGlobal",
];

const GLOBAL_ENGRAVE_FIELDS = [
  "name",
  "nameTW",
  "nameTH",
  "stageName",
  "stageNameTW",
  "stageNameTH",
];

const GLOBAL_TEXT_LOCALES = [
  "en",
  "tw",
  "th",
];

const GLOBAL_UPCOMING_FIELDS = [
  "global",
  "nameEn",
  "globalOpenDate",
  "globalParts",
];

// A locale that lost its text has to show up as a change.
const EMPTY_TEXTS = {
  en: null,
  jp: null,
  kr: null,
  tw: null,
  th: null,
};

// Rewording a chapter leaves a few passages behind. Losing more than this
// share of the index is more likely an extraction gone wrong.
const STALE_STORY_SHARE = 0.02;

type Fallback = FullSync["fallback"];

type TextRow = {
  locale: string;
};

type CafeRow = Pick<CafePiece, "id" | "names"> &
  Partial<Pick<CafePiece, "isReleasedGlobal">>;

function sorted(ids: number[]) {
  return ids.toSorted((a, b) => a - b);
}

function simpleFullSync(
  changes: UpdateChange[],
  total: number,
  noun: string,
): FullSync | null {
  const reason = fullSyncReason(changes.length, total, noun);

  return reason
    ? {
        reason,
        fallback: null,
      }
    : null;
}

function newStudentsOf({ students }: UpdateContext) {
  return students.filter((student) => student.isNew);
}

/** A full sync that can still be done for the run's new students alone. */
function newStudentsFallback(
  context: UpdateContext,
  apply: (students: UpdateStudent[]) => Promise<ApplyResult>,
): Fallback {
  const students = newStudentsOf(context);

  return students.length > 0
    ? {
        label: "only the new students",
        apply: () => apply(students),
      }
    : null;
}

function byStudent(context: UpdateContext) {
  return new Map(
    context.students.map((student) => [
      student.pathName,
      student,
    ]),
  );
}

function isOnGlobal(context: UpdateContext, student: UpdateStudent) {
  return (
    context.gameStudents.find((data) => data.Id === student.characterId)
      ?.IsReleased[1] ?? false
  );
}

/** One change per student out of the changes to their rows. */
function groupByStudent(
  context: UpdateContext,
  rows: (RowChange & {
    studentId: string;
    servers: GameServer[];
  })[],
  noun: string,
): (UpdateChange & {
  studentId: string;
})[] {
  const students = byStudent(context);

  return [
    ...Map.groupBy(rows, (row) => row.studentId),
  ].map(([studentId, own]) => {
    const student = students.get(studentId);

    const servers = student?.isNew
      ? releasedOn(isOnGlobal(context, student))
      : [
          ...new Set(own.flatMap((row) => row.servers)),
        ];

    return {
      studentId,
      kind: student?.isNew ? "new" : "changed",
      servers,
      label: `${studentLabel(student, studentId)}: ${countKinds(own)} ${noun}`,
      diffs: own.flatMap(({ id, diffs }) =>
        diffs.map((diff) => ({
          ...diff,
          field: `${id.slice(studentId.length + 1)} ${diff.field}`,
        })),
      ),
    };
  });
}

/** The students a step should have something for, but found nothing. */
function missingWarning(
  context: UpdateContext,
  devNames: string[],
  noun: string,
) {
  const names = context.students
    .filter((student) => devNames.includes(student.devName))
    .map((student) => student.name);

  return names.length > 0
    ? [
        `The game files have no ${noun} for ${names.join(", ")}.`,
      ]
    : [];
}

async function planGifts(context: UpdateContext): Promise<UpdatePlan> {
  const { gifts } = await context.mx.listGifts(context.files);

  const [savedGifts, savedStudents] = await Promise.all([
    db.gift.findMany(),
    db.student.findMany({
      select: {
        id: true,
        giftsAdored: {
          select: {
            id: true,
          },
        },
        giftsLoved: {
          select: {
            id: true,
          },
        },
        giftsLiked: {
          select: {
            id: true,
          },
        },
      },
    }),
  ]);

  const byId = new Map(
    gifts.map((gift) => [
      String(gift.id),
      gift,
    ]),
  );

  const giftRows = diffRows(
    new Map(
      savedGifts.map((gift) => [
        String(gift.id),
        gift,
      ]),
    ),
    new Map(
      gifts.map((gift) => [
        String(gift.id),
        toGiftRow(gift),
      ]),
    ),
  );

  const changedGifts = giftRows.map(({ id }) => byId.get(id) as GiftData);

  const tagsByCharacterId = new Map(
    context.gameStudents.map((data) => [
      data.Id,
      data,
    ]),
  );

  const preferences = context.students.flatMap((student) => {
    const tags = tagsByCharacterId.get(student.characterId);

    return tags
      ? {
          student,
          tags,
          favor: sortGiftsByPreference(gifts, tags),
        }
      : [];
  });

  const savedFavor = new Map(
    savedStudents.map((student) => [
      student.id,
      {
        adored: sorted(student.giftsAdored.map(({ id }) => id)),
        loved: sorted(student.giftsLoved.map(({ id }) => id)),
        liked: sorted(student.giftsLiked.map(({ id }) => id)),
      },
    ]),
  );

  const newFavor = new Map(
    preferences.map(({ student, favor }) => [
      student.pathName,
      {
        adored: sorted(favor.adored),
        loved: sorted(favor.loved),
        liked: sorted(favor.liked),
      },
    ]),
  );

  const changedIds = new Set(
    diffRows(savedFavor, newFavor).map(({ id }) => id),
  );

  const giftNames = new Map([
    ...savedGifts.map(
      (gift) =>
        [
          gift.id,
          gift.name,
        ] as const,
    ),
    ...gifts.map(
      (gift) =>
        [
          gift.id,
          toGiftRow(gift).name,
        ] as const,
    ),
  ]);

  function named(favor: FavorGifts | undefined) {
    return Object.fromEntries(
      Object.entries(favor ?? {}).map(([preference, ids]) => [
        preference,
        ids.map((id) => giftNames.get(id) ?? String(id)),
      ]),
    );
  }

  const changedPreferences = preferences.filter(({ student }) =>
    changedIds.has(student.pathName),
  );

  const giftTags = new Set(gifts.flatMap((gift) => gift.tags));

  // Many older students have a unique tag no gift was ever made for
  const newPreferences = preferences.filter(({ student }) => student.isNew);

  const warnings = newPreferences.flatMap(({ student, tags }) => {
    const unknown = tags.FavorItemUniqueTags.filter(
      (tag) => !giftTags.has(tag),
    );

    return unknown.length > 0
      ? `No gift has ${student.name}'s unique tags ${unknown.join(", ")} yet, so their gifts are incomplete.`
      : [];
  });

  const changes: UpdateChange[] = [
    ...giftRows.map(({ id, kind, fields, diffs }) => ({
      kind,
      diffs,
      servers:
        kind === "new"
          ? releasedOn(Boolean(byId.get(id)?.names.en))
          : serversOf(fields, GLOBAL_GIFT_FIELDS),
      label: `${toGiftRow(byId.get(id) as GiftData).name}`,
    })),
    ...changedPreferences.map(({ student }) => ({
      kind: student.isNew ? ("new" as const) : ("changed" as const),
      servers: releasedOn(false),
      label: `${student.name}'s favorite gifts`,
      diffs: student.isNew
        ? []
        : diffRow(
            named(savedFavor.get(student.pathName)),
            named(newFavor.get(student.pathName)),
          ),
    })),
  ];

  return {
    changes,
    warnings,
    fullSync: simpleFullSync(
      changes,
      gifts.length + preferences.length,
      "gifts and students' preferences",
    ),
    apply: async () => {
      for (const gift of changedGifts) {
        await saveGift(gift);
      }

      for (const { student, favor } of changedPreferences) {
        await saveFavorGifts(student.pathName, favor);
      }

      return {
        summary: `${changedGifts.length} gifts and ${changedPreferences.length} students' preferences saved`,
        problems: [],
      };
    },
  };
}

function textColumns<T extends TextRow>(texts: T[]) {
  return Object.fromEntries(
    texts.map(({ locale, ...text }) => [
      locale,
      text,
    ]),
  );
}

async function planSkills(context: UpdateContext): Promise<UpdatePlan> {
  const result = await context.mx.extractStudentSkills({
    ...context.files,
    students: context.students,
    effectNames: {
      en: localizeTable.EN.buffName,
    },
  });

  requireGlobal(result.gameVersion.global, result.warnings);

  const [skills, effects] = await Promise.all([
    db.studentSkill.findMany({
      include: {
        texts: {
          omit: {
            skillId: true,
          },
        },
        effects: {
          select: {
            effectId: true,
          },
        },
      },
    }),
    db.skillEffect.findMany({
      include: {
        texts: {
          omit: {
            effectId: true,
          },
        },
      },
    }),
  ]);

  const effectRows = diffRows(
    new Map(
      effects.map(({ texts, ...effect }) => [
        effect.id,
        {
          ...effect,
          texts: textColumns(texts),
        },
      ]),
    ),
    new Map(
      result.effects.map((effect) => [
        effect.id,
        {
          ...toEffectRow(effect),
          texts: effect.texts,
        },
      ]),
    ),
  );

  const before = new Map(
    skills.map(({ texts, effects: own, ...skill }) => [
      skill.id,
      {
        ...skill,
        ...textColumns(texts),
        effectIds: own.map(({ effectId }) => effectId).toSorted(),
      },
    ]),
  );

  const after = new Map(
    result.skills.map((skill) => [
      skill.id,
      {
        ...toSkillRow(skill),
        ...EMPTY_TEXTS,
        ...skill.texts,
        effectIds: skill.effectIds.toSorted(),
      },
    ]),
  );

  const extracted = new Set(result.skills.map((skill) => skill.studentId));

  const removed = skills
    .filter((skill) => extracted.has(skill.studentId) && !after.has(skill.id))
    .map((skill) => ({
      id: skill.id,
      kind: "removed" as const,
      fields: [],
      diffs: [],
    }));

  const changes = groupByStudent(
    context,
    [
      ...diffRows(before, after),
      ...removed,
    ].map((row) => ({
      ...row,
      studentId: row.id.slice(0, row.id.indexOf(":")),
      servers: serversOf(row.fields, GLOBAL_TEXT_LOCALES),
    })),
    "skills",
  );

  function save(studentIds: Set<string>) {
    return saveSkills(result, studentIds);
  }

  const reason =
    fullSyncReason(
      changes.length,
      context.students.length,
      "students' skills",
    ) ??
    fullSyncReason(effectRows.length, result.effects.length, "skill effects");

  return {
    changes: [
      ...changes,
      ...effectRows.map(({ id, kind, diffs }) => ({
        kind,
        diffs,
        servers: releasedOn(false),
        label: `Effect ${id}`,
      })),
    ],
    warnings: [
      ...result.warnings,
      ...missingWarning(context, result.missing, "skills"),
    ],
    fullSync: reason
      ? {
          reason,
          fallback: newStudentsFallback(context, (students) =>
            saveSkillsOnlyOf(result, students),
          ),
        }
      : null,
    apply: () => save(new Set(changes.map((change) => change.studentId))),
  };
}

/** Leaves the effects the students' skills don't have as they are. */
function saveSkillsOnlyOf(
  result: ExtractStudentSkillsResult,
  students: UpdateStudent[],
) {
  const studentIds = new Set(students.map((student) => student.pathName));

  const effectIds = new Set(
    result.skills
      .filter((skill) => studentIds.has(skill.studentId))
      .flatMap((skill) => skill.effectIds),
  );

  return saveSkills(
    {
      ...result,
      effects: result.effects.filter((effect) => effectIds.has(effect.id)),
    },
    studentIds,
  );
}

async function saveSkills(
  result: ExtractStudentSkillsResult,
  studentIds: Set<string>,
): Promise<ApplyResult> {
  const saved = await saveStudentSkills({
    ...result,
    skills: result.skills.filter((skill) => studentIds.has(skill.studentId)),
  });

  return {
    summary: `${saved.skills} skills of ${saved.students} students and ${saved.effects} effects saved`,
    problems: [],
  };
}

async function planBondStories(context: UpdateContext): Promise<UpdatePlan> {
  const result = await context.mx.extractBondStories({
    ...context.files,
    students: context.students,
  });

  requireGlobal(result.gameVersion.global, result.warnings);

  const saved = await db.studentBondStory.findMany();

  const before = new Map(
    saved.map((episode) => [
      episode.id,
      episode,
    ]),
  );

  const after = new Map(
    result.episodes.map((episode) => [
      episode.id,
      toBondStoryRow(episode),
    ]),
  );

  const extracted = new Set(
    result.episodes.map((episode) => episode.studentId),
  );

  const removed = saved
    .filter(({ id, studentId }) => extracted.has(studentId) && !after.has(id))
    .map(({ id }) => ({
      id,
      kind: "removed" as const,
      fields: [],
      diffs: [],
    }));

  const changes = groupByStudent(
    context,
    [
      ...diffRows(before, after),
      ...removed,
    ].map((row) => ({
      ...row,
      studentId: row.id.slice(0, row.id.indexOf(":")),
      servers: serversOf(row.fields, GLOBAL_TITLE_FIELDS),
    })),
    "episodes",
  );

  const reason = fullSyncReason(
    changes.length,
    context.students.length,
    "students' bond stories",
  );

  return {
    changes,
    warnings: [
      ...result.warnings,
      ...missingWarning(context, result.missing, "bond stories"),
    ],
    fullSync: reason
      ? {
          reason,
          fallback: newStudentsFallback(context, (students) =>
            saveEpisodes(
              result,
              new Set(students.map((student) => student.pathName)),
            ),
          ),
        }
      : null,
    apply: () =>
      saveEpisodes(result, new Set(changes.map((change) => change.studentId))),
  };
}

async function saveEpisodes(
  result: ExtractBondStoriesResult,
  studentIds: Set<string>,
): Promise<ApplyResult> {
  const saved = await saveBondStories({
    ...result,
    episodes: result.episodes.filter((episode) =>
      studentIds.has(episode.studentId),
    ),
  });

  return {
    summary: `${saved.episodes} episodes of ${saved.students} students saved`,
    problems: [],
  };
}

async function planEngrave(context: UpdateContext): Promise<UpdatePlan> {
  const result = await context.mx.extractEngrave({
    ...context.files,
    students: context.students,
  });

  requireGlobal(result.gameVersion.global, result.warnings);

  const [savedSteps, savedStudents] = await Promise.all([
    db.engraveStep.findMany(),
    db.studentEngrave.findMany(),
  ]);

  const steps = diffRows(
    new Map(
      savedSteps.map((step) => [
        String(step.step),
        step,
      ]),
    ),
    new Map(
      result.steps.map((step) => [
        String(step.step),
        toEngraveStepRow(step),
      ]),
    ),
  );

  const students = diffRows(
    new Map(
      savedStudents.map((student) => [
        student.studentId,
        student,
      ]),
    ),
    new Map(
      result.students.map((student) => [
        student.studentId,
        toStudentEngraveRow(student),
      ]),
    ),
  );

  const byId = byStudent(context);

  const changes: UpdateChange[] = [
    ...steps.map((row) => ({
      kind: row.kind,
      servers: serversOf(row.fields, GLOBAL_ENGRAVE_FIELDS),
      label: `Step ${row.id}`,
      diffs: row.diffs,
    })),
    ...students.map((row) => ({
      kind: row.kind,
      servers: [
        "JP" as const,
      ],
      label: studentLabel(byId.get(row.id), row.id),
      diffs: row.diffs,
    })),
  ];

  const changedIds = new Set(students.map(({ id }) => id));

  const reason = fullSyncReason(
    students.length,
    context.students.length,
    "students' bonuses",
  );

  return {
    changes,
    warnings: [
      ...result.warnings,
      ...missingWarning(context, result.missing, "Mindscape Bloom"),
    ],
    fullSync: reason
      ? {
          reason,
          fallback: newStudentsFallback(context, (newStudents) =>
            saveEngraveOf(
              result,
              new Set(newStudents.map((student) => student.pathName)),
            ),
          ),
        }
      : null,
    apply: () => saveEngraveOf(result, changedIds),
  };
}

async function saveEngraveOf(
  result: ExtractEngraveResult,
  studentIds: Set<string>,
): Promise<ApplyResult> {
  const saved = await saveEngrave({
    ...result,
    students: result.students.filter(({ studentId }) =>
      studentIds.has(studentId),
    ),
  });

  return {
    summary: `${saved.steps} steps and ${saved.students} students saved`,
    problems: [],
  };
}

async function planItems(context: UpdateContext): Promise<UpdatePlan> {
  const { items } = await context.mx.extractGameItems(context.files);
  const saved = await db.gameItem.findMany();

  const after = new Map(
    items.map((item) => [
      `${item.parcelType}:${item.id}`,
      toGameItemRow(item),
    ]),
  );

  const changes = diffRows(
    new Map(
      saved.map((item) => [
        `${item.parcelType}:${item.itemId}`,
        item,
      ]),
    ),
    after,
  ).map(({ id, kind, fields, diffs }) => {
    const row = after.get(id);

    return {
      kind,
      diffs,
      servers:
        kind === "new"
          ? releasedOn(Boolean(row?.name))
          : serversOf(fields, GLOBAL_NAME_FIELDS),
      label: `${row?.name ?? row?.nameJP ?? row?.iconName} (${id})`,
    };
  });

  return {
    changes,
    warnings: [],
    fullSync: simpleFullSync(changes, items.length, "items"),
    apply: async () => {
      const { items: count } = await saveGameItems(items);

      return {
        summary: `${count} items saved`,
        problems: [],
      };
    },
  };
}

async function planFurniture(context: UpdateContext): Promise<UpdatePlan> {
  const { furniture } = await context.mx.listFurniture(context.files);
  const saved = await db.furniture.findMany();

  const { rows, unknownCharacterIds } = toFurnitureRows(
    furniture,
    new Map(
      context.students.map((student) => [
        student.characterId,
        student.pathName,
      ]),
    ),
  );

  const after = new Map(
    rows.map((row) => [
      String(row.id),
      row,
    ]),
  );

  const changes = diffRows(
    new Map(
      saved.map((piece) => [
        String(piece.id),
        piece,
      ]),
    ),
    after,
  ).map(({ id, kind, fields, diffs }) => {
    const row = after.get(id);

    return {
      kind,
      diffs,
      servers:
        kind === "new"
          ? releasedOn(row?.isReleasedGlobal ?? false)
          : serversOf(fields, [
              ...GLOBAL_NAME_FIELDS,
              "isReleasedGlobal",
            ]),
      label: `${row?.name ?? row?.nameJP ?? row?.iconName}`,
    };
  });

  return {
    changes,
    warnings:
      unknownCharacterIds.length > 0
        ? [
            `Furniture mentions students the database doesn't have: ${unknownCharacterIds.join(", ")}.`,
          ]
        : [],
    fullSync: simpleFullSync(changes, rows.length, "furniture pieces"),
    apply: async () => {
      const { furniture: count } = await saveFurniture(furniture);

      return {
        summary: `${count} pieces saved`,
        problems: [],
      };
    },
  };
}

function rowsById(rows: CafeRow[]) {
  return new Map(
    rows.map((row) => [
      String(row.id),
      row,
    ]),
  );
}

async function planCafe(context: UpdateContext): Promise<UpdatePlan> {
  const listed = await context.mx.listCafe(context.files);
  const published = await readPublishedCafe();

  function planRows(
    label: string,
    before: CafeRow[] | undefined,
    after: CafeRow[],
  ): UpdateChange[] {
    const rows = rowsById(after);

    const removed = (before ?? [])
      .filter(({ id }) => !rows.has(String(id)))
      .map(({ id, names }) => ({
        kind: "removed" as const,
        servers: [
          "JP" as const,
        ],
        label: `${label} ${names.en ?? names.jp ?? id}`,
      }));

    const changed = diffRows(rowsById(before ?? []), rows).map(
      ({ id, kind, fields, diffs }) => {
        const row = rows.get(id);

        return {
          kind,
          diffs,
          servers:
            kind === "new"
              ? releasedOn(row?.isReleasedGlobal ?? false)
              : serversOf(fields, [
                  "names",
                  "isReleasedGlobal",
                ]),
          label: `${label} ${row?.names.en ?? row?.names.jp ?? id}`,
        };
      },
    );

    return [
      ...changed,
      ...removed,
    ];
  }

  const limitDiffs = published
    ? diffRow(
        {
          comfortLimits: published.comfortLimits,
        },
        {
          comfortLimits: listed.comfortLimits,
        },
      )
    : [];

  const pieces = planRows("Piece", published?.pieces, listed.pieces);

  const changes = [
    ...pieces,
    ...planRows("Set", published?.sets, listed.sets),
    ...planRows("Preset", published?.presets, listed.presets),
    ...(limitDiffs.length > 0
      ? [
          {
            kind: "changed" as const,
            servers: [
              "JP" as const,
            ],
            label: "Comfort limits",
            diffs: limitDiffs,
          },
        ]
      : []),
  ];

  return {
    changes,
    warnings: [],
    fullSync: simpleFullSync(pieces, listed.pieces.length, "cafe pieces"),
    apply: async () => {
      const result = await context.mx.extractCafe({
        ...context.files,
        outDir: CAFE_DIR,
      });

      const uploaded = await uploadModels(result);

      return {
        summary: `${result.catalog.pieces.length} pieces, ${uploaded} new files uploaded`,
        problems: result.warnings,
      };
    },
  };
}

/** Changed models need a sync by hand. */
async function planStudentModels(context: UpdateContext): Promise<UpdatePlan> {
  const listed = await context.mx.listStudentModels(context.files);
  const published = await readPublishedStudentModels();

  const before =
    published?.students.map(({ characterId }) => characterId) ?? [];

  const added = listed.studentIds.filter((id) => !before.includes(id));
  const removed = before.filter((id) => !listed.studentIds.includes(id));

  const students = await db.student.findMany({
    where: {
      schaleDbId: {
        in: [
          ...added,
          ...removed,
        ],
      },
    },
    select: {
      schaleDbId: true,
      name: true,
    },
  });

  const names = new Map(
    students.map(({ schaleDbId, name }) => [
      schaleDbId,
      name,
    ]),
  );

  function changeOf(kind: UpdateChange["kind"], id: number): UpdateChange {
    return {
      kind,
      servers: [
        "JP",
      ],
      label: names.get(id) ?? String(id),
    };
  }

  const changes = [
    ...added.map((id) => changeOf("new", id)),
    ...removed.map((id) => changeOf("removed", id)),
  ];

  return {
    changes,
    warnings: [],
    fullSync: simpleFullSync(
      changes,
      listed.studentIds.length,
      "students' models",
    ),
    apply: async () => {
      const result = await context.mx.extractStudentModels({
        ...context.files,
        outDir: STUDENT_MODELS_DIR,
      });

      const uploaded = await uploadModels(result);

      return {
        summary: `${result.catalog.students.length} students, ${uploaded} new files uploaded`,
        problems: result.warnings,
      };
    },
  };
}

async function planMissions(context: UpdateContext): Promise<UpdatePlan> {
  const result = await context.mx.extractMissions(context.files);

  requireGlobal(result.gameVersion.global, result.warnings);

  // Saving replaces every mission, so nothing would be left
  if (result.missions.length === 0) {
    throw new Error("No missions were found in the game files.");
  }

  const saved = await db.campaignMission.findMany({
    omit: {
      solutions: true,
    },
  });

  const after = new Map(
    result.missions.map((mission) => [
      String(mission.id),
      mission,
    ]),
  );

  const changed = diffRows(
    new Map(
      saved.map((mission) => [
        String(mission.id),
        mission,
      ]),
    ),
    after,
  ).map(({ id, kind, fields, diffs }) => {
    const mission = after.get(id);

    return {
      kind,
      diffs,
      servers:
        kind === "new"
          ? releasedOn(mission?.isReleasedGlobal ?? false)
          : serversOf(fields, [
              "isReleasedGlobal",
            ]),
      label: `${mission ? missionLabel(mission) : id}`,
    };
  });

  const removed = saved
    .filter((mission) => !after.has(String(mission.id)))
    .map((mission) => ({
      kind: "removed" as const,
      servers: releasedOn(false),
      label: missionLabel(mission),
    }));

  const changes = [
    ...changed,
    ...removed,
  ];

  return {
    changes,
    warnings: result.warnings,
    fullSync:
      removed.length > 0
        ? {
            reason: `${removed.length} missions weren't found in the game files and would be deleted`,
            fallback: null,
          }
        : simpleFullSync(changes, result.missions.length, "missions"),
    apply: async () => {
      const { missions, unsolved } = await saveMissions(
        result,
        context.files.logger.info,
      );

      return {
        summary: `${missions} missions saved`,
        problems: unsolved.map((label) => `No route found for ${label}`),
      };
    },
  };
}

function upcomingLabel(row: ReturnType<typeof toUpcomingRows>[number]) {
  const data = row.data as Record<string, unknown>;
  const name = data.nameEn ?? data.nameJp ?? data.boss;

  return name ? `${row.id} (${name})` : row.id;
}

/** `diffRows` only looks at the new row's fields, so removed ones need a value. */
function absentFields(data: Record<string, unknown> = {}) {
  return Object.fromEntries(
    Object.keys(data).map((field) => [
      field,
      undefined,
    ]),
  );
}

async function planUpcoming(context: UpdateContext): Promise<UpdatePlan> {
  const result = await context.mx.extractUpcomingContent(context.files);

  requireGlobal(result.gameVersion.global, result.warnings);

  const saved = await db.upcomingContent.findMany();
  const rows = toUpcomingRows(result);

  const byId = new Map(
    rows.map((row) => [
      row.id,
      row,
    ]),
  );

  const savedData = new Map(
    saved.map((row) => [
      row.id,
      row.data as Record<string, unknown>,
    ]),
  );

  // Seasons and events that got too old to be listed don't count as a change
  const changes = diffRows(
    savedData,
    new Map(
      rows.map((row) => [
        row.id,
        {
          ...absentFields(savedData.get(row.id)),
          ...(row.data as Record<string, unknown>),
        },
      ]),
    ),
  ).map(({ id, kind, fields, diffs }) => {
    const row = byId.get(id) as (typeof rows)[number];
    const data = row.data as Record<string, unknown>;

    return {
      kind,
      diffs,
      servers:
        kind === "new"
          ? releasedOn(Boolean(data.global ?? data.globalOpenDate))
          : serversOf(fields, GLOBAL_UPCOMING_FIELDS),
      label: `${upcomingLabel(row)}`,
    };
  });

  return {
    changes,
    warnings: result.warnings,
    fullSync: simpleFullSync(
      changes,
      rows.length,
      "raids, events and chapters",
    ),
    apply: async () => {
      const { saved: count, removed } = await saveUpcomingContent(result);

      return {
        summary: `${count} raids, events and chapters saved, ${removed} removed`,
        problems: [],
      };
    },
  };
}

async function planStories(context: UpdateContext): Promise<UpdatePlan> {
  const { globalSqlcipherKey, cacheDir, logger } = context.files;

  const result = await context.mx.extractStories({
    globalSqlcipherKey,
    cacheDir,
    logger,
  });

  const records = buildStoryRecords(result.episodes);

  // Syncing deletes every passage that isn't in the records
  if (records.length === 0) {
    throw new Error("No story passages were found in the game files.");
  }

  const { changed, stale } = await diffStoryIndex(records);

  const chapterTitles = new Map(
    result.episodes.map((episode) => [
      episode.chapterId,
      episode.chapterTitle,
    ]),
  );

  const chapters = Map.groupBy(changed, (record) => record.metadata.chapterId);

  const changes: UpdateChange[] = [
    ...[
      ...chapters,
    ].map(([chapterId, own]) => ({
      kind: "changed" as const,
      servers: [
        "Global" as const,
      ],
      label: `${chapterTitles.get(chapterId) ?? chapterId} (${chapterId}): ${own.length} passages`,
    })),
    ...(stale.length > 0
      ? [
          {
            kind: "removed" as const,
            servers: [
              "Global" as const,
            ],
            label: `${stale.length} passages that no longer exist`,
          },
        ]
      : []),
  ];

  const losesMany = stale.length > records.length * STALE_STORY_SHARE;

  const reason = losesMany
    ? `${stale.length} indexed passages weren't found in the game files and would be deleted`
    : fullSyncReason(changed.length, records.length, "story passages");

  return {
    changes,
    warnings: result.warnings,
    fullSync: reason
      ? {
          reason,
          fallback: null,
        }
      : null,
    apply: async () => {
      const synced = await syncStoryIndex(records, {
        onProgress: logger.info,
      });

      return {
        summary: `${synced.upserted} passages indexed, ${synced.deleted} removed`,
        problems: [],
      };
    },
  };
}

function assetChanges(
  context: UpdateContext,
  studentIds: string[],
  servers: GameServer[],
): UpdateChange[] {
  const students = byStudent(context);

  return studentIds.map((id) => ({
    kind: students.get(id)?.isNew ? "new" : "changed",
    servers,
    label: studentLabel(students.get(id), id),
  }));
}

async function planImages(context: UpdateContext): Promise<UpdatePlan> {
  const { sqlcipherKey, cacheDir, logger } = context.files;

  const checked = await context.mx.checkImageAssets({
    sqlcipherKey,
    cacheDir,
    logger,
    students: context.students,
    spriteVariantOverrides: SPRITE_VARIANT_OVERRIDES,
    readPublished: createPublishedReader(),
  });

  const ids = new Set(checked.students);

  async function apply(students: UpdateStudent[]): Promise<ApplyResult> {
    const { result, stills, uploaded } = await syncImageAssets({
      students,
      sqlcipherKey,
      refreshVariants: true,
    });

    return {
      summary: `${uploaded?.uploaded.length ?? 0} files uploaded for ${students.length} students and the shared icons`,
      problems: [
        ...result.missing.map((entry) => `Missing: ${entry}`),
        ...(stills?.failed ?? []).map(
          (id) => `Lobby still failed to render: ${id}`,
        ),
        ...(result.sources
          ? []
          : [
              "The images' sources couldn't be recorded, so the next check lists them again",
            ]),
      ],
    };
  }

  const unrecorded = new Set(checked.unrecorded.students);

  const changes = assetChanges(context, checked.students, [
    "JP",
  ]).map((change, i) =>
    change.kind === "changed" && unrecorded.has(checked.students[i])
      ? {
          ...change,
          kind: "unrecorded" as const,
        }
      : change,
  );

  const reason = fullSyncReason(
    ids.size,
    context.students.length,
    "students' images",
  );

  const needsRecording = changes.some(({ kind }) => kind === "unrecorded");

  return {
    changes: [
      ...changes,
      ...(checked.sharedIcons
        ? [
            {
              kind: checked.unrecorded.sharedIcons
                ? ("unrecorded" as const)
                : ("changed" as const),
              servers: releasedOn(true),
              label:
                "Shared icons (items, furniture, skills, effects, emblems)",
            },
          ]
        : []),
    ],
    warnings: [],
    fullSync: reason
      ? {
          reason: needsRecording
            ? "nothing recorded which game files the published images were made from, so they may or may not be outdated; making them once records it"
            : reason,
          fallback: newStudentsFallback(context, apply) ?? {
            label: "only the shared icons",
            apply: () => apply([]),
          },
        }
      : null,
    apply: () =>
      apply(context.students.filter((student) => ids.has(student.pathName))),
  };
}

async function planAudio(context: UpdateContext): Promise<UpdatePlan> {
  const { sqlcipherKey, globalSqlcipherKey } = context.files;

  const checked = await context.mx.checkAudioAssets({
    ...context.files,
    students: context.students,
    readPublished: createPublishedReader(),
  });

  const { gameVersion, publishedVersion } = checked;

  // Transcripts and track titles can change without a new audio file
  const outdated = (
    [
      "jp",
      "global",
    ] as const
  ).filter((server) => publishedVersion?.[server] !== gameVersion[server]);

  async function apply(
    students: UpdateStudent[],
    bgm: boolean,
  ): Promise<ApplyResult> {
    const { result, uploaded } = await syncAudioAssets({
      students,
      sqlcipherKey,
      globalSqlcipherKey,
      bgm,
    });

    return {
      summary: `${uploaded?.uploaded.length ?? 0} files uploaded`,
      problems: result.missing.map((entry) => `Missing: ${entry}`),
    };
  }

  const reason = checked.isFirstRun
    ? "no audio has been published yet"
    : fullSyncReason(
        checked.students.length,
        context.students.length,
        "students' voice lines",
      );

  return {
    changes: [
      ...assetChanges(context, checked.students, [
        "JP",
      ]),
      ...checked.bgm.map((name) => ({
        kind: "changed" as const,
        servers: releasedOn(false),
        label: `BGM ${name}`,
      })),
      ...outdated.map((server) => ({
        kind: "changed" as const,
        servers: [
          server === "jp" ? ("JP" as const) : ("Global" as const),
        ],
        label: `Transcripts and track titles are from ${publishedVersion?.[server] ?? "no version"}`,
      })),
    ],
    warnings: [],
    fullSync: reason
      ? {
          reason,
          fallback: newStudentsFallback(context, (students) =>
            apply(students, false),
          ),
        }
      : null,
    // Sources that haven't changed are skipped, so this only extracts the rest
    apply: () => apply(context.students, true),
  };
}

/** In the order they have to be applied, after the students themselves. */
export const UPDATE_STEPS: UpdateStep[] = [
  {
    id: "gifts",
    title: "Gifts",
    plan: planGifts,
    savesStudents: true,
  },
  {
    id: "skills",
    title: "Skills",
    plan: planSkills,
    savesStudents: true,
  },
  {
    id: "bond-stories",
    title: "Bond stories",
    plan: planBondStories,
    savesStudents: true,
  },
  {
    id: "engrave",
    title: "Mindscape Bloom",
    plan: planEngrave,
    savesStudents: true,
  },
  {
    id: "items",
    title: "Items",
    plan: planItems,
  },
  {
    id: "furniture",
    title: "Furniture",
    plan: planFurniture,
    savesStudents: true,
  },
  {
    id: "cafe",
    title: "Cafe planner",
    plan: planCafe,
  },
  {
    id: "student-models",
    title: "Student models",
    plan: planStudentModels,
  },
  {
    id: "missions",
    title: "Missions",
    plan: planMissions,
  },
  {
    id: "upcoming",
    title: "Upcoming content",
    plan: planUpcoming,
  },
  {
    id: "stories",
    title: "Stories",
    plan: planStories,
  },
  {
    id: "images",
    title: "Images",
    plan: planImages,
    savesStudents: true,
  },
  {
    id: "audio",
    title: "Audio",
    plan: planAudio,
    savesStudents: true,
  },
];
