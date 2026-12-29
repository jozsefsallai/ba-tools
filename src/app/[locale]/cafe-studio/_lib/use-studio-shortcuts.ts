import { useEffect, useRef } from "react";

const EDITABLE = "input, textarea, select, [contenteditable=true]";
const OVERLAY = "[role=dialog], [role=menu], [role=listbox]";

type StudioShortcuts = {
  undo: () => void;
  redo: () => void;
  rotate: () => void;
  duplicate: () => void;
  toggleInteraction: () => void;
  remove: () => void;
  deselect: () => void;
  nudge: (right: number, up: number) => void;
};

function actionFor(event: KeyboardEvent, shortcuts: StudioShortcuts) {
  const key = event.key.toLowerCase();

  if (event.ctrlKey || event.metaKey) {
    if (key === "z") {
      return event.shiftKey ? shortcuts.redo : shortcuts.undo;
    }

    return key === "y" ? shortcuts.redo : null;
  }

  if (event.altKey) {
    return null;
  }

  const actions: Record<string, () => void> = {
    r: shortcuts.rotate,
    d: shortcuts.duplicate,
    i: shortcuts.toggleInteraction,
    delete: shortcuts.remove,
    backspace: shortcuts.remove,
    escape: shortcuts.deselect,
    arrowright: () => shortcuts.nudge(1, 0),
    arrowleft: () => shortcuts.nudge(-1, 0),
    arrowup: () => shortcuts.nudge(0, 1),
    arrowdown: () => shortcuts.nudge(0, -1),
  };

  return actions[key] ?? null;
}

export function useStudioShortcuts(
  shortcuts: StudioShortcuts,
  hasSelection: boolean,
) {
  const latest = useRef({
    shortcuts,
    hasSelection,
  });

  latest.current = {
    shortcuts,
    hasSelection,
  };

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;

      if (
        event.defaultPrevented ||
        target?.closest(EDITABLE) ||
        target?.closest(OVERLAY)
      ) {
        return;
      }

      // Without a piece selected, the arrows scroll the lists
      const needsSelection = !event.ctrlKey && !event.metaKey;

      if (needsSelection && !latest.current.hasSelection) {
        return;
      }

      const action = actionFor(event, latest.current.shortcuts);

      if (action) {
        event.preventDefault();
        action();
      }
    }

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
