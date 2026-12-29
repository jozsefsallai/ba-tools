"use client";

import { useLocale } from "next-intl";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useStudents } from "@/hooks/use-students";
import { cafeAssets } from "@/lib/cafe-planner/assets";
import {
  MAX_LAYOUT_STUDENTS,
  type PieceIndex,
} from "@/lib/cafe-planner/layout";
import type { LayoutStudent } from "@/lib/data/layout-students";
import type {
  CafeCatalog,
  CafePiece,
  StudentModel,
} from "@/lib/game-data/contract";
import { studentModelAssets } from "@/lib/student-models";
import { getBaseStudentId, getStudentModeAliases } from "@/lib/student-utils";

// "Hoshino (Armed) / Tank": which form it is doesn't matter in the cafe
const FORM_RE = / \/ .+$/;

type StudentModels = ReadonlyMap<number, StudentModel>;

type CafePieces = {
  catalog: CafeCatalog;
  index: PieceIndex;
};

type CafeStudents = {
  /** Null while they're loading, or if that failed. */
  students: StudentModels | null;
  studentsByAnyId: ReadonlyMap<number, LayoutStudent>;
  studentsById: ReadonlyMap<number, LayoutStudent>;
};

export type CafeData = CafePieces & CafeStudents;

export const cafeDataContext = createContext<CafeData | null>(null);

export function useCafeData() {
  const data = useContext(cafeDataContext);

  if (!data) {
    throw new Error("useCafeData needs a cafeDataContext");
  }

  return data;
}

/**
 * Forms without a model are the one that has it, which isn't always the first: Hoshino (Armed)'s
 * is the second. Shun (Swimsuit) and Shunling both have one.
 */
function useCafeStudentMaps(models: StudentModels | null): CafeStudents {
  const { students } = useStudents();

  return useMemo(() => {
    const aliases = getStudentModeAliases(students);
    const mainForms = new Map<string, LayoutStudent>();

    for (const student of students) {
      const firstForm = aliases.get(student.id) ?? student.id;

      if (!mainForms.has(firstForm) || models?.has(student.schaleDbId)) {
        mainForms.set(firstForm, {
          ...student,
          name: student.name.replace(FORM_RE, ""),
        });
      }
    }

    const studentsByAnyId = new Map<number, LayoutStudent>();

    for (const student of students) {
      const mainForm = mainForms.get(aliases.get(student.id) ?? student.id);

      const form =
        mainForm?.id !== student.id && models?.has(student.schaleDbId)
          ? student
          : mainForm;

      if (form) {
        studentsByAnyId.set(student.schaleDbId, form);
      }
    }

    return {
      students: models,
      studentsByAnyId,
      studentsById: new Map(
        [
          ...studentsByAnyId.values(),
        ].map((student) => [
          student.schaleDbId,
          student,
        ]),
      ),
    };
  }, [
    students,
    models,
  ]);
}

export function useCafeCatalog() {
  const [pieces, setPieces] = useState<CafePieces | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const [models, setModels] = useState<StudentModels | null>(null);

  const students = useCafeStudentMaps(models);

  const load = useCallback(async () => {
    setHasFailed(false);

    studentModelAssets.loadCatalog().then(
      (catalog) =>
        setModels(
          new Map(
            catalog.students.map((student) => [
              student.characterId,
              student,
            ]),
          ),
        ),
      () => {},
    );

    try {
      const catalog = await cafeAssets.loadCatalog();

      setPieces({
        catalog,
        index: new Map(
          catalog.pieces.map((piece) => [
            piece.id,
            piece,
          ]),
        ),
      });
    } catch {
      setHasFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [
    load,
  ]);

  const data = useMemo<CafeData | null>(
    () =>
      pieces && {
        ...pieces,
        ...students,
      },
    [
      pieces,
      students,
    ],
  );

  return {
    data,
    hasFailed,
    retry: load,
  };
}

export function useCafeName() {
  const locale = useLocale();

  return useCallback(
    ({ id, names }: Pick<CafePiece, "id" | "names">) => {
      const name =
        locale === "ja" ? (names.jp ?? names.en) : (names.en ?? names.jp);

      return name ?? String(id);
    },
    [
      locale,
    ],
  );
}

export function useCafeSetNames() {
  const { catalog } = useCafeData();

  const cafeName = useCafeName();

  return useMemo(
    () =>
      new Map(
        catalog.sets.map((set) => [
          set.id,
          cafeName(set),
        ]),
      ),
    [
      catalog,
      cafeName,
    ],
  );
}

export function useCafeStudents() {
  return useCafeData().studentsById;
}

/** Students with a model, in one variant each. */
export function usePresentIds(characterIds: number[]) {
  const { students, studentsByAnyId } = useCafeData();

  return useMemo(() => {
    const present = new Map<string, number>();

    for (const id of characterIds) {
      const student = studentsByAnyId.get(id);

      if (!student || !students?.has(student.schaleDbId)) {
        continue;
      }

      const baseId = getBaseStudentId(student);

      if (!present.has(baseId)) {
        present.set(baseId, student.schaleDbId);
      }
    }

    return [
      ...present.values(),
    ].slice(0, MAX_LAYOUT_STUDENTS);
  }, [
    characterIds,
    students,
    studentsByAnyId,
  ]);
}

export function useVisitors(presentIds: number[]) {
  const { students } = useCafeData();

  return useMemo(
    () => students && presentIds.flatMap((id) => students.get(id) ?? []),
    [
      students,
      presentIds,
    ],
  );
}

export function usePlaceableStudents(presentIds: number[]) {
  const { students, studentsById } = useCafeData();

  return useMemo(() => {
    const presentBaseIds = new Set(
      presentIds.flatMap((id) => {
        const student = studentsById.get(id);

        return student ? getBaseStudentId(student) : [];
      }),
    );

    return [
      ...studentsById.values(),
    ].filter(
      (student) =>
        students?.has(student.schaleDbId) &&
        !presentBaseIds.has(getBaseStudentId(student)),
    );
  }, [
    presentIds,
    students,
    studentsById,
  ]);
}
