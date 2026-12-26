import { useState } from "react";
import { useIsWide } from "@/hooks/use-is-wide";

const MIN_WIDTH_WITH_PANEL = 720;

export type StudentSelection = ReturnType<typeof useStudentSelection>;

type StudentSelectionOptions = {
  selectsFirst?: boolean;
  /** Can be selected too, but aren't stepped through */
  unlistedIds?: string[];
};

function scrollToTile(id: string) {
  document
    .querySelector(`[data-roster-tile="${CSS.escape(id)}"]`)
    ?.scrollIntoView({
      block: "nearest",
    });
}

export function useStudentSelection(
  ids: string[],
  { selectsFirst = true, unlistedIds = [] }: StudentSelectionOptions = {},
) {
  const [containerRef, wide] = useIsWide<HTMLDivElement>(MIN_WIDTH_WITH_PANEL);

  const [selected, setSelected] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const fallback = wide && selectsFirst ? (ids[0] ?? null) : null;

  const current =
    selected !== null &&
    (ids.includes(selected) || unlistedIds.includes(selected))
      ? selected
      : fallback;

  const index = current === null ? -1 : ids.indexOf(current);

  function select(id: string | null) {
    setSelected(id);
    setSheetOpen(id !== null && !wide);
  }

  function moveTo(id: string) {
    setSelected(id);
    scrollToTile(id);
  }

  function step(offset: number) {
    const next = ids[index + offset];

    if (next !== undefined) {
      moveTo(next);
    }
  }

  return {
    containerRef,
    wide,
    sheetOpen,
    current,
    highlighted: wide || sheetOpen ? current : null,
    index,
    hasPrevious: index > 0,
    hasNext: current !== null && index < ids.length - 1,
    select,
    moveTo,
    step,
    closeSheet: () => setSheetOpen(false),
    neighbor: ids[index + 1] ?? ids[index - 1] ?? null,
  };
}
