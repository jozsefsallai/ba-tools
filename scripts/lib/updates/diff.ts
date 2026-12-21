import { diffValues, type FieldDiff } from "./field-diff";
import type { GameServer, UpdateChange, UpdateStudent } from "./types";

// From this share of changed rows on, a step rewrites most of what's there.
const FULL_SYNC_SHARE = 0.5;

// Below this many rows, a large share is still a small sync.
const FULL_SYNC_MIN_ROWS = 20;

type Row = Record<string, unknown>;

export type RowChange = {
  id: string;
  kind: UpdateChange["kind"];
  fields: string[];
  diffs: FieldDiff[];
};

// Rows go through JSON so that dates, `undefined` and `null` compare the same
// on both sides.
function normalize(row: Row): Row {
  return JSON.parse(
    JSON.stringify(row, (_, value) => (value === null ? undefined : value)),
  );
}

export function diffRow(before: Row, after: Row): FieldDiff[] {
  return diffValues("", normalize(before), normalize(after));
}

/** Compares the fields `after` has; what else a saved row holds doesn't count. */
export function diffRows(
  before: Map<string, Row>,
  after: Map<string, Row>,
): RowChange[] {
  const changes: RowChange[] = [];

  for (const [id, row] of after) {
    const saved = before.get(id);

    if (!saved) {
      changes.push({
        id,
        kind: "new",
        fields: [],
        diffs: [],
      });

      continue;
    }

    const known = Object.fromEntries(
      Object.keys(row).map((field) => [
        field,
        saved[field],
      ]),
    );

    const diffs = diffRow(known, row);

    if (diffs.length > 0) {
      changes.push({
        id,
        kind: "changed",
        fields: [
          ...new Set(diffs.map(({ field }) => field.split(".")[0])),
        ],
        diffs,
      });
    }
  }

  return changes;
}

/** The servers a change comes from, given the fields only Global fills in. */
export function serversOf(
  fields: string[],
  globalFields: readonly string[],
): GameServer[] {
  const fromGlobal = fields.filter((field) => globalFields.includes(field));

  if (fromGlobal.length === 0) {
    return [
      "JP",
    ];
  }

  return fromGlobal.length === fields.length
    ? [
        "Global",
      ]
    : [
        "JP",
        "Global",
      ];
}

export function releasedOn(isOnGlobal: boolean): GameServer[] {
  return isOnGlobal
    ? [
        "JP",
        "Global",
      ]
    : [
        "JP",
      ];
}

/** Why a step is a full sync, or `null` when it only touches a part. */
export function fullSyncReason(
  changed: number,
  total: number,
  noun: string,
): string | null {
  if (total < FULL_SYNC_MIN_ROWS || changed < total * FULL_SYNC_SHARE) {
    return null;
  }

  return changed === total
    ? `all ${total} ${noun} are new or changed`
    : `${changed} of ${total} ${noun} are new or changed`;
}

export function studentLabel(student: UpdateStudent | undefined, id: string) {
  return student ? `${student.name} (${student.pathName})` : id;
}

export function requireGlobal(
  global: string | null,
  warnings: string[],
): asserts global is string {
  if (global === null) {
    throw new Error(
      `Global's files couldn't be read, and saving without them would lose its texts. ${warnings.join(" ")}`.trim(),
    );
  }
}
