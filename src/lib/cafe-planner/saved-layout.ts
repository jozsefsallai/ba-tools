import { type CafeLayout, createKey } from "@/lib/cafe-planner/layout";
import type { CafePlacement } from "@/lib/game-data/contract";
import type { Doc } from "~convex/dataModel";

export const MAX_LAYOUT_NAME_LENGTH = 80;

export type LayoutContent = Pick<
  Doc<"cafeLayout">,
  "name" | "visibility" | "showCreator" | "room" | "pieces"
>;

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
}: Pick<LayoutContent, "room" | "pieces">): CafeLayout {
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
  };
}

function comparable(content: LayoutContent) {
  const { name, visibility, showCreator, room, pieces } = content;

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
  ]);
}

export function isSameContent(a: LayoutContent, b: LayoutContent) {
  return comparable(a) === comparable(b);
}
