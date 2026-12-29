import { type CafeLayout, createKey } from "@/lib/cafe-planner/layout";
import type { CafePlacement } from "@/lib/game-data/contract";
import type { Doc } from "~convex/dataModel";

export const MAX_LAYOUT_NAME_LENGTH = 80;

/** Layouts saved before students could be placed lack the optional fields. */
export type AccountLayoutContent = Pick<
  Doc<"cafeLayout">,
  | "name"
  | "visibility"
  | "showCreator"
  | "room"
  | "pieces"
  | "characterIds"
  | "disabledInteractions"
>;

export type LayoutContent = Required<AccountLayoutContent>;

export function contentOf({
  name,
  visibility,
  showCreator,
  room,
  pieces,
  characterIds,
  disabledInteractions,
}: LayoutContent): LayoutContent {
  return {
    name,
    visibility,
    showCreator,
    room,
    pieces,
    characterIds,
    disabledInteractions,
  };
}

export function toPlacements({ pieces }: CafeLayout): CafePlacement[] {
  return pieces.map(({ pieceId, surface, x, y, rotation }) => ({
    pieceId,
    surface,
    x,
    y,
    rotation,
  }));
}

export function toLayout({
  room,
  pieces,
  disabledInteractions,
}: Pick<LayoutContent, keyof CafeLayout>): CafeLayout {
  return {
    room: {
      floor: room.floor,
      wallpaper: room.wallpaper,
      background: room.background,
    },
    pieces: pieces.map((piece) => ({
      ...piece,
      key: createKey(),
    })),
    disabledInteractions,
  };
}

function comparable(content: AccountLayoutContent) {
  const {
    name,
    visibility,
    showCreator,
    room,
    pieces,
    characterIds = [],
    disabledInteractions = [],
  } = content;

  return JSON.stringify([
    name,
    visibility,
    showCreator,
    room.floor,
    room.wallpaper,
    room.background,
    pieces.map(({ pieceId, surface, x, y, rotation }) => [
      pieceId,
      surface,
      x,
      y,
      rotation,
    ]),
    characterIds,
    disabledInteractions,
  ]);
}

export function isSameContent(
  a: AccountLayoutContent,
  b: AccountLayoutContent,
) {
  return comparable(a) === comparable(b);
}
