import { db } from "../db";
import type { FurnitureData } from "./contract";

export type SaveFurnitureResult = {
  furniture: number;
  /** Pieces skipped because none of their students is in the database yet. */
  skipped: number[];
  unknownCharacterIds: number[];
};

function toRow(piece: FurnitureData, studentIds: string[]) {
  return {
    id: piece.id,
    name: piece.names.en ?? null,
    nameJP: piece.names.jp ?? null,
    nameKR: piece.names.kr ?? null,
    nameTW: piece.names.tw ?? null,
    nameTH: piece.names.th ?? null,
    iconName: piece.iconName,
    rarity: piece.rarity,
    category: piece.category,
    studentIds,
    isReleasedGlobal: piece.isReleasedGlobal,
  };
}

export function toFurnitureRows(
  furniture: FurnitureData[],
  studentIdByCharacterId: Map<number, string>,
) {
  const unknownCharacterIds = new Set<number>();
  const skipped: number[] = [];
  const rows: ReturnType<typeof toRow>[] = [];

  for (const piece of furniture) {
    const studentIds: string[] = [];

    for (const characterId of piece.characterIds) {
      const studentId = studentIdByCharacterId.get(characterId);

      if (studentId) {
        studentIds.push(studentId);
      } else {
        unknownCharacterIds.add(characterId);
      }
    }

    if (studentIds.length === 0) {
      skipped.push(piece.id);
      continue;
    }

    rows.push(toRow(piece, studentIds));
  }

  return {
    rows,
    skipped,
    unknownCharacterIds: [
      ...unknownCharacterIds,
    ].sort((a, b) => a - b),
  };
}

export async function saveFurniture(
  furniture: FurnitureData[],
): Promise<SaveFurnitureResult> {
  const students = await db.student.findMany({
    select: {
      id: true,
      schaleDbId: true,
    },
  });

  const { rows, skipped, unknownCharacterIds } = toFurnitureRows(
    furniture,
    new Map(
      students.map((student) => [
        student.schaleDbId,
        student.id,
      ]),
    ),
  );

  // One upsert per row is a round trip each, which a remote database can't
  // fit in the default 5 seconds.
  await db.$transaction(
    async (tx) => {
      for (const row of rows) {
        await tx.furniture.upsert({
          where: {
            id: row.id,
          },
          create: row,
          update: row,
        });
      }
    },
    {
      maxWait: 10_000,
      timeout: 120_000,
    },
  );

  return {
    furniture: rows.length,
    skipped,
    unknownCharacterIds,
  };
}
