import { useCallback, useEffect, useRef } from "react";
import { useHistory } from "@/hooks/use-history";
import { track } from "@/lib/analytics/posthog.client";
import { type CafeLayout, createKey } from "@/lib/cafe-planner/layout";
import { layoutStore } from "@/lib/cafe-planner/layout-store";
import type { LocalLayout } from "@/lib/cafe-planner/merge-layouts";
import {
  isSameContent,
  type LayoutContent,
  toLayout,
  toPlacements,
} from "@/lib/cafe-planner/saved-layout";

type LayoutEditorOptions = {
  /** The open layout, or undefined for one that isn't saved until something is changed. */
  saved: LocalLayout | undefined;
  blank: LayoutContent;
};

function contentOf({
  name,
  visibility,
  showCreator,
  room,
  pieces,
}: LayoutContent): LayoutContent {
  return {
    name,
    visibility,
    showCreator,
    room,
    pieces,
  };
}

/**
 * Edits the open layout and saves every change right away. Changes that come from another
 * tab or device replace what's shown.
 */
export function useLayoutEditor({ saved, blank }: LayoutEditorOptions) {
  const content = saved ?? blank;

  const {
    state: layout,
    set: change,
    reset,
    ...history
  } = useHistory<CafeLayout>(() => toLayout(content));

  const draftId = useRef(createKey());
  const openId = useRef(saved?.id ?? draftId.current);
  const shown = useRef(layout);

  const saveDetails = useCallback(
    (changes: Partial<LayoutContent>) => {
      const next = {
        ...contentOf(content),
        ...changes,
      };

      layoutStore.save(saved?.id ?? draftId.current, next);

      if (!saved) {
        track("cafe_layout_created", {
          source: "blank",
          piece_count: next.pieces.length,
        });
      }
    },
    [
      saved,
      content,
    ],
  );

  useEffect(() => {
    if (layout === shown.current) {
      return;
    }

    shown.current = layout;

    saveDetails({
      room: layout.room,
      pieces: toPlacements(layout),
    });
  }, [
    layout,
  ]);

  useEffect(() => {
    if (!saved) {
      return;
    }

    // Undo stays within a layout, but a draft that was just saved is still the same one
    const switched = saved.id !== openId.current;

    openId.current = saved.id;

    const current = {
      ...contentOf(saved),
      room: shown.current.room,
      pieces: toPlacements(shown.current),
    };

    if (!switched && isSameContent(current, saved)) {
      return;
    }

    const next = toLayout(saved);

    shown.current = next;
    reset(next);
  }, [
    saved,
    reset,
  ]);

  // The open layout was deleted
  useEffect(() => {
    if (saved) {
      return;
    }

    const next = toLayout(blank);

    draftId.current = createKey();
    openId.current = draftId.current;
    shown.current = next;
    reset(next);
  }, [
    saved === undefined,
    blank,
    reset,
  ]);

  return {
    ...history,
    layout,
    content,
    change,
    saveDetails,
  };
}
