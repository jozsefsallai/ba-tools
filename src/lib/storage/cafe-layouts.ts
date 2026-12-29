import { z } from "zod";
import { toGameIds, toLayoutStudentIds } from "@/lib/cafe-planner/layout";
import type { LocalLayout } from "@/lib/cafe-planner/merge-layouts";
import type { CafePlacement, CafeSurface } from "@/lib/game-data/contract";
import { Storage } from "@/lib/storage";

const STORAGE_KEY = "cafe_layouts";
const VERSION = 1;

const SURFACES: CafeSurface[] = [
  "floor",
  "left",
  "right",
];

/** Piece id, surface, x, y, rotation. Browsers only give a site a few megabytes. */
type PackedPiece = z.infer<typeof packedPieceSchema>;

type StoredLayouts = {
  version: typeof VERSION;
  userId: string | null;
  currentId: string | null;
  layouts: z.infer<typeof packedLayoutSchema>[];
};

export type CafeLayoutsData = {
  /** Who was signed in last, for when the account can't be reached. */
  userId: string | null;
  currentId: string | null;
  layouts: LocalLayout[];
};

const packedPieceSchema = z.tuple([
  z.number(),
  z
    .int()
    .min(0)
    .max(SURFACES.length - 1),
  z.number(),
  z.number(),
  z.number(),
]);

const packedLayoutSchema = z.object({
  id: z.string(),
  name: z.string(),
  visibility: z.enum([
    "private",
    "public",
  ]),
  showCreator: z.boolean(),
  room: z.object({
    floor: z.number().nullable(),
    wallpaper: z.number().nullable(),
    background: z.number().nullable(),
  }),
  pieces: z.array(packedPieceSchema),
  characterIds: z.array(z.unknown()).default([]).transform(toLayoutStudentIds),
  disabledInteractions: z.array(z.unknown()).default([]).transform(toGameIds),
  updatedAt: z.number(),
  owner: z.string().nullable(),
  docId: z.string().nullable(),
  syncedRevision: z.number().nullable(),
  isShared: z.boolean().default(false),
  dirty: z.boolean(),
  deleted: z.boolean(),
});

const storedSchema = z.object({
  version: z.literal(VERSION),
  userId: z.string().nullable(),
  currentId: z.string().nullable(),
  layouts: z.array(z.unknown()),
});

const storage = new Storage<StoredLayouts>(STORAGE_KEY);

export const CAFE_LAYOUTS_STORAGE_KEY = `jbat_${STORAGE_KEY}`;

function pack(placement: CafePlacement): PackedPiece {
  return [
    placement.pieceId,
    SURFACES.indexOf(placement.surface),
    placement.x,
    placement.y,
    placement.rotation,
  ];
}

function unpack([
  pieceId,
  surface,
  x,
  y,
  rotation,
]: PackedPiece): CafePlacement {
  return {
    pieceId,
    surface: SURFACES[surface],
    x,
    y,
    rotation,
  };
}

function readStored() {
  try {
    return storedSchema.safeParse(storage.get()).data;
  } catch {
    return undefined;
  }
}

export function readCafeLayouts(): CafeLayoutsData {
  const stored = readStored();

  // One damaged layout doesn't take the others with it
  const layouts = (stored?.layouts ?? []).flatMap((entry) => {
    const { data } = packedLayoutSchema.safeParse(entry);

    return data
      ? {
          ...data,
          pieces: data.pieces.map(unpack),
        }
      : [];
  });

  return {
    userId: stored?.userId ?? null,
    currentId: stored?.currentId ?? null,
    layouts,
  };
}

/** Throws when the browser has no room left or blocks storage. */
export function writeCafeLayouts({
  userId,
  currentId,
  layouts,
}: CafeLayoutsData) {
  storage.set({
    version: VERSION,
    userId,
    currentId,
    layouts: layouts.map((layout) => ({
      ...layout,
      pieces: layout.pieces.map(pack),
    })),
  });
}
