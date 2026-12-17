import { useCallback, useReducer } from "react";

const HISTORY_LIMIT = 200;

type History<T> = {
  past: T[];
  present: T;
  future: T[];
};

type Action<T> =
  | {
      type: "set";
      update: (present: T) => T;
    }
  | {
      type: "undo";
    }
  | {
      type: "redo";
    }
  | {
      type: "reset";
      present: T;
    };

function reducer<T>(history: History<T>, action: Action<T>): History<T> {
  switch (action.type) {
    case "set": {
      const next = action.update(history.present);

      if (next === history.present) {
        return history;
      }

      return {
        past: [
          ...history.past,
          history.present,
        ].slice(-HISTORY_LIMIT),
        present: next,
        future: [],
      };
    }

    case "undo": {
      const previous = history.past.at(-1);

      if (previous === undefined) {
        return history;
      }

      return {
        past: history.past.slice(0, -1),
        present: previous,
        future: [
          history.present,
          ...history.future,
        ],
      };
    }

    case "redo": {
      const [next, ...future] = history.future;

      if (next === undefined) {
        return history;
      }

      return {
        past: [
          ...history.past,
          history.present,
        ],
        present: next,
        future,
      };
    }

    case "reset": {
      return {
        past: [],
        present: action.present,
        future: [],
      };
    }
  }
}

export function useHistory<T>(initial: () => T) {
  const [history, dispatch] = useReducer(
    reducer as (history: History<T>, action: Action<T>) => History<T>,
    undefined,
    () => ({
      past: [],
      present: initial(),
      future: [],
    }),
  );

  const set = useCallback(
    (update: (present: T) => T) =>
      dispatch({
        type: "set",
        update,
      }),
    [],
  );

  const undo = useCallback(
    () =>
      dispatch({
        type: "undo",
      }),
    [],
  );

  const redo = useCallback(
    () =>
      dispatch({
        type: "redo",
      }),
    [],
  );

  const reset = useCallback(
    (present: T) =>
      dispatch({
        type: "reset",
        present,
      }),
    [],
  );

  return {
    state: history.present,
    set,
    reset,
    undo,
    redo,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
  };
}
