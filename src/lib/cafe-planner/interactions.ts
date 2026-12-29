import type {
  CafeLayout,
  PieceIndex,
  PlacedPiece,
} from "@/lib/cafe-planner/layout";
import type { CafeInteraction, CafePiece } from "@/lib/game-data/contract";

export type PlannedInteraction = {
  placed: PlacedPiece;
  interaction: CafeInteraction;
  studentIds: number[];
};

export function isInteractive({ interactions = [] }: CafePiece) {
  return interactions.length > 0;
}

export function usablePieces({
  pieces,
  disabledInteractions,
}: Omit<CafeLayout, "room">) {
  return pieces.filter(
    ({ pieceId }) => !disabledInteractions.includes(pieceId),
  );
}

function unique<T>(items: T[]) {
  return [
    ...new Set(items),
  ];
}

function randomOf<T>(items: T[]) {
  return items[Math.floor(Math.random() * items.length)];
}

function participants(
  { characterIds, optionalIds = [] }: CafeInteraction,
  free: ReadonlySet<number>,
) {
  return characterIds.every((id) => free.has(id))
    ? [
        ...characterIds,
        ...optionalIds.filter((id) => free.has(id)),
      ]
    : [];
}

/** Students and pieces with more scenes aren't likelier to be picked. */
function pickFairly(options: PlannedInteraction[]) {
  const studentId = randomOf(
    unique(options.flatMap((option) => option.studentIds)),
  );

  const theirs = options.filter((option) =>
    option.studentIds.includes(studentId),
  );

  const placed = randomOf(unique(theirs.map((option) => option.placed)));

  return randomOf(theirs.filter((option) => option.placed === placed));
}

/**
 * Like in the game, students who can use a piece together do so. Scenes that are already going on
 * only end for one with more students.
 */
export function planInteractions(
  studentIds: number[],
  layout: Omit<CafeLayout, "room">,
  index: PieceIndex,
  current: PlannedInteraction[],
): PlannedInteraction[] {
  const usable = usablePieces(layout);

  const free = new Set(studentIds);
  const planned: PlannedInteraction[] = [];

  function isCurrent({ placed, interaction }: PlannedInteraction) {
    return current.some(
      (other) =>
        other.placed.key === placed.key &&
        other.interaction.asset === interaction.asset,
    );
  }

  function largestOptions() {
    const options = usable
      .filter(({ key }) => planned.every(({ placed }) => placed.key !== key))
      .flatMap((placed) =>
        (index.get(placed.pieceId)?.interactions ?? []).map((interaction) => ({
          placed,
          interaction,
          studentIds: participants(interaction, free),
        })),
      );

    const most = Math.max(
      1,
      ...options.map((option) => option.studentIds.length),
    );

    return options.filter((option) => option.studentIds.length === most);
  }

  for (
    let options = largestOptions();
    options.length > 0;
    options = largestOptions()
  ) {
    const choice = options.find(isCurrent) ?? pickFairly(options);

    planned.push(choice);

    for (const id of choice.studentIds) {
      free.delete(id);
    }
  }

  return planned;
}
