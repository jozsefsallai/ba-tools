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
import { loadCafeCatalog } from "@/lib/cafe-planner/assets";
import type { PieceIndex } from "@/lib/cafe-planner/layout";
import type { CafeCatalog, CafePiece } from "@/lib/game-data/contract";
import { getStudentModeAliases } from "@/lib/student-utils";

export type CafeData = {
  catalog: CafeCatalog;
  index: PieceIndex;
};

type CatalogState =
  | {
      status: "loading" | "failed";
    }
  | {
      status: "ready";
      data: CafeData;
    };

export const cafeDataContext = createContext<CafeData | null>(null);

export function useCafeData() {
  const data = useContext(cafeDataContext);

  if (!data) {
    throw new Error("useCafeData needs a cafeDataContext");
  }

  return data;
}

export function useCafeCatalog() {
  const [state, setState] = useState<CatalogState>({
    status: "loading",
  });

  const load = useCallback(async () => {
    setState({
      status: "loading",
    });

    try {
      const catalog = await loadCafeCatalog();

      setState({
        status: "ready",
        data: {
          catalog,
          index: new Map(
            catalog.pieces.map((piece) => [
              piece.id,
              piece,
            ]),
          ),
        },
      });
    } catch {
      setState({
        status: "failed",
      });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [
    load,
  ]);

  return {
    state,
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

/**
 * The site's students by the character ids the furniture refers to. Dual-form students are
 * listed on their furniture once per form, but the cafe treats them as one.
 */
export function useCafeStudents() {
  const { students } = useStudents();

  return useMemo(() => {
    const aliases = getStudentModeAliases(students);

    return new Map(
      students
        .filter(({ id }) => !aliases.has(id))
        .map((student) => [
          student.schaleDbId,
          student,
        ]),
    );
  }, [
    students,
  ]);
}
