"use client";

import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useMemo,
  useState,
} from "react";
import { v4 as uuid } from "uuid";
import type {
  EditableConfig,
  StudentItem,
} from "@/app/[locale]/formation-display/_components/formation-preview";
import { useUserPreferences } from "@/hooks/use-preferences";
import {
  createEmptyFormationRow,
  DEFAULT_NEW_FORMATION_STUDENT_STAR_LEVEL,
  type FormationEditorRow,
} from "@/lib/formation-display-utils";
import {
  type FormationType,
  resolveStarterOrders,
  TACTICAL_RELAY_STRIKER_MAX,
} from "@/lib/formation-type";
import type { Student } from "@/lib/types";

export type UseFormationRowsEditorOptions = {
  rows: FormationEditorRow[];
  setRows: Dispatch<SetStateAction<FormationEditorRow[]>>;
  formationType: FormationType | undefined;
  formationId: string | null | undefined;
};

type StudentGroup = "strikers" | "specials" | "tcs";

type StudentItemUpdate = Parameters<EditableConfig["onWantsToUpdate"]>[1];

function replaceRow(
  rows: FormationEditorRow[],
  index: number,
  row: FormationEditorRow,
) {
  return rows.map((current, i) => (i === index ? row : current));
}

function appendToGroup(
  row: FormationEditorRow,
  group: StudentGroup,
  item: StudentItem,
): FormationEditorRow {
  return {
    ...row,
    [group]: [
      ...row[group],
      item,
    ],
  };
}

function containsStudent(items: StudentItem[], studentId: string) {
  return items.some((item) => item.student?.id === studentId);
}

// TCS is only ever chosen manually, so the explicit type is enough here.
function strikerGroupFor(
  row: FormationEditorRow,
  formationType: FormationType | undefined,
): StudentGroup {
  if (
    formationType === "tacticalRelay" &&
    row.strikers.length >= TACTICAL_RELAY_STRIKER_MAX
  ) {
    return "tcs";
  }

  return "strikers";
}

function groupForNewStudent(
  row: FormationEditorRow,
  student: Student,
  formationType: FormationType | undefined,
): StudentGroup | null {
  if (student.combatClass === "Main") {
    if (
      containsStudent(row.strikers, student.id) ||
      containsStudent(row.tcs, student.id)
    ) {
      return null;
    }

    return strikerGroupFor(row, formationType);
  }

  if (student.combatClass === "Support") {
    return containsStudent(row.specials, student.id) ? null : "specials";
  }

  return null;
}

function renumberStarters(items: StudentItem[], orders: Map<string, number>) {
  return items.map((item) =>
    item.starter
      ? {
          ...item,
          starterOrder: orders.get(item.id),
        }
      : item,
  );
}

function updateTcsItem(
  row: FormationEditorRow,
  itemId: string,
  newData: StudentItemUpdate,
): FormationEditorRow {
  const { starter: _starter, starterOrder: _order, ...tcsData } = newData;

  return {
    ...row,
    tcs: row.tcs.map((candidate) =>
      candidate.id === itemId
        ? {
            ...candidate,
            ...tcsData,
          }
        : candidate,
    ),
  };
}

// Turning a starter on puts it last in the starter order; turning one off
// closes the gap it leaves.
function updateRowItem(
  row: FormationEditorRow,
  itemId: string,
  newData: StudentItemUpdate,
): FormationEditorRow {
  if (row.tcs.some((candidate) => candidate.id === itemId)) {
    return updateTcsItem(row, itemId, newData);
  }

  const rowItems = [
    ...row.strikers,
    ...row.specials,
  ];

  const item = rowItems.find((candidate) => candidate.id === itemId);

  if (!item) {
    return row;
  }

  const isEnablingStarter = newData.starter === true && !item.starter;
  const isDisablingStarter = newData.starter === false && item.starter;
  const starterCount = rowItems.filter((candidate) => candidate.starter).length;

  const effectiveData = isEnablingStarter
    ? {
        ...newData,
        starterOrder: starterCount + 1,
      }
    : newData;

  let updatedItems = rowItems.map((candidate) =>
    candidate.id === itemId
      ? {
          ...candidate,
          ...effectiveData,
        }
      : candidate,
  );

  if (isEnablingStarter) {
    const orders = resolveStarterOrders(rowItems);

    orders.set(itemId, starterCount + 1);
    updatedItems = renumberStarters(updatedItems, orders);
  } else if (isDisablingStarter) {
    updatedItems = renumberStarters(
      updatedItems,
      resolveStarterOrders(updatedItems),
    );
  }

  return {
    ...row,
    strikers: updatedItems.filter((candidate) =>
      row.strikers.some((striker) => striker.id === candidate.id),
    ),
    specials: updatedItems.filter((candidate) =>
      row.specials.some((special) => special.id === candidate.id),
    ),
  };
}

function createGroupSetter(
  setRows: Dispatch<SetStateAction<FormationEditorRow[]>>,
  rowIndex: number,
  group: StudentGroup,
): Dispatch<SetStateAction<StudentItem[]>> {
  return (action) => {
    setRows((prev) => {
      const row = prev[rowIndex];

      if (!row) {
        return prev;
      }

      const nextItems =
        typeof action === "function" ? action(row[group]) : action;

      return replaceRow(prev, rowIndex, {
        ...row,
        [group]: nextItems,
      });
    });
  };
}

export function useFormationRowsEditor({
  rows,
  setRows,
  formationType,
  formationId,
}: UseFormationRowsEditorOptions) {
  const { preferences } = useUserPreferences();

  const [activeRowIndex, setActiveRowIndex] = useState(0);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  function addStudent(student: Student) {
    const item: StudentItem = {
      id: uuid(),
      student,
      ...(preferences.formationDisplay.defaultLevelEnabled
        ? {
            level: preferences.formationDisplay.defaultLevel,
          }
        : {}),
      ...(!formationId
        ? {
            starLevel: DEFAULT_NEW_FORMATION_STUDENT_STAR_LEVEL,
          }
        : {}),
    };

    setRows((prev) => {
      const row = prev[activeRowIndex];

      if (!row) {
        return prev;
      }

      const group = groupForNewStudent(row, student, formationType);

      if (!group) {
        return prev;
      }

      return replaceRow(prev, activeRowIndex, appendToGroup(row, group, item));
    });
  }

  const removeItem = useCallback(
    (itemId: string) => {
      setSelectedItemId((prev) => (prev === itemId ? null : prev));

      setRows((prev) =>
        prev.map((row) => ({
          ...row,
          strikers: row.strikers.filter((item) => item.id !== itemId),
          specials: row.specials.filter((item) => item.id !== itemId),
          tcs: row.tcs.filter((item) => item.id !== itemId),
        })),
      );
    },
    [
      setRows,
    ],
  );

  const swapStudent = useCallback(
    (itemId: string, student: Student) => {
      function swap(item: StudentItem): StudentItem {
        return item.id === itemId
          ? {
              ...item,
              student,
            }
          : item;
      }

      setRows((prev) =>
        prev.map((row) => {
          const items = [
            ...row.strikers,
            ...row.specials,
            ...row.tcs,
          ];

          if (
            !items.some((item) => item.id === itemId) ||
            containsStudent(items, student.id)
          ) {
            return row;
          }

          return {
            ...row,
            strikers: row.strikers.map(swap),
            specials: row.specials.map(swap),
            tcs: row.tcs.map(swap),
          };
        }),
      );
    },
    [
      setRows,
    ],
  );

  const updateItem = useCallback(
    (itemId: string, newData: StudentItemUpdate) => {
      setRows((prev) => prev.map((row) => updateRowItem(row, itemId, newData)));
    },
    [
      setRows,
    ],
  );

  function addEmptyCard(combatClass: "striker" | "special") {
    const item: StudentItem = {
      id: uuid(),
    };

    setRows((prev) =>
      prev.map((row, i) => {
        if (i !== activeRowIndex) {
          return row;
        }

        const group =
          combatClass === "striker"
            ? strikerGroupFor(row, formationType)
            : "specials";

        return appendToGroup(row, group, item);
      }),
    );
  }

  function addFormationRow() {
    const newIndex = rows.length;

    setRows((prev) => [
      ...prev,
      createEmptyFormationRow(),
    ]);

    setActiveRowIndex(newIndex);
  }

  function removeFormationRow() {
    if (rows.length <= 1) {
      return;
    }

    const next = rows.filter((_, i) => i !== activeRowIndex);

    setRows(next);
    setActiveRowIndex(Math.min(activeRowIndex, next.length - 1));
  }

  const editableConfigByRow = useMemo((): EditableConfig[] => {
    return rows.map((row, rowIndex) => ({
      selectedItemId,
      rowStudentIds: new Set(
        [
          ...row.strikers,
          ...row.specials,
          ...row.tcs,
        ].flatMap((item) =>
          item.student
            ? [
                item.student.id,
              ]
            : [],
        ),
      ),
      onItemSelected: setSelectedItemId,
      setStrikers: createGroupSetter(setRows, rowIndex, "strikers"),
      setSpecials: createGroupSetter(setRows, rowIndex, "specials"),
      setTcs: createGroupSetter(setRows, rowIndex, "tcs"),
      onWantsToRemove: removeItem,
      onWantsToUpdate: updateItem,
      onWantsToSwapStudent: swapStudent,
    }));
  }, [
    rows,
    selectedItemId,
    removeItem,
    updateItem,
    swapStudent,
    setRows,
  ]);

  return {
    activeRowIndex,
    setActiveRowIndex,
    addStudent,
    removeItem,
    updateItem,
    addEmptyCard,
    addFormationRow,
    removeFormationRow,
    editableConfigByRow,
  };
}
