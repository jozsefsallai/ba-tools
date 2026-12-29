import type { LayoutContent } from "@/lib/cafe-planner/saved-layout";
import type { CafeCatalog, CafePieceKind } from "@/lib/game-data/contract";

/** The room every cafe starts with: the game lists its pieces first. */
export function blankContent(
  { pieces }: CafeCatalog,
  name: string,
): LayoutContent {
  function firstOf(kind: CafePieceKind) {
    return pieces.find((piece) => piece.kind === kind)?.id ?? null;
  }

  return {
    name,
    visibility: "private",
    showCreator: false,
    room: {
      floor: firstOf("floor"),
      wallpaper: firstOf("wallpaper"),
      background: firstOf("background"),
    },
    pieces: [],
    characterIds: [],
    disabledInteractions: [],
  };
}

export function freeName(name: string, taken: string[]) {
  const names = new Set(taken);

  if (!names.has(name)) {
    return name;
  }

  let number = 2;

  while (names.has(`${name} ${number}`)) {
    number++;
  }

  return `${name} ${number}`;
}
