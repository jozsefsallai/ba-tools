import { useMemo } from "react";
import {
  useCafeSetNames,
  useCafeStudents,
} from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import type { CafePiece } from "@/lib/game-data/contract";
import { orderStudentsByFuzzyNameQuery } from "@/lib/student-search-query";
import { commandScore } from "@/lib/text-score";

// Anything lower only shares scattered letters with the search
const MIN_SCORE = 0.2;

// Below a match at the start of a word. Japanese has no spaces, so a word in the middle of
// a name isn't found otherwise.
const CONTAINS_SCORE = 0.5;

// A piece's own name comes before its set's and its students'
const RELATED_WEIGHT = 0.8;

function scoreName(name: string, search: string) {
  const score = commandScore(name, search, []);

  return name.toLowerCase().includes(search.toLowerCase())
    ? Math.max(score, CONTAINS_SCORE)
    : score;
}

/** Finds pieces by their name, their set's, or their students' as in the student picker. */
export function usePieceSearch(pieces: CafePiece[], query: string) {
  const setNames = useCafeSetNames();

  const studentsById = useCafeStudents();

  return useMemo(() => {
    const search = query.trim();

    if (!search) {
      return pieces;
    }

    const { primaryScores, secondaryScores } = orderStudentsByFuzzyNameQuery(
      [
        ...studentsById.values(),
      ],
      search,
    );

    function studentScore(characterId: number) {
      const id = studentsById.get(characterId)?.id ?? "";

      return primaryScores.get(id) ?? secondaryScores.get(id) ?? 0;
    }

    function nameScore(piece: CafePiece) {
      const setName = piece.setId === null ? null : setNames.get(piece.setId);

      const own = Object.values(piece.names).map((name) =>
        name ? scoreName(name, search) : 0,
      );

      return Math.max(
        ...own,
        setName ? scoreName(setName, search) * RELATED_WEIGHT : 0,
      );
    }

    return pieces
      .map((piece) => {
        const byName = nameScore(piece);
        const byStudent = Math.max(0, ...piece.characterIds.map(studentScore));

        return {
          piece,
          matches: byName > MIN_SCORE || byStudent > 0,
          score: Math.max(byName, byStudent * RELATED_WEIGHT),
        };
      })
      .filter(({ matches }) => matches)
      .sort((a, b) => b.score - a.score)
      .map(({ piece }) => piece);
  }, [
    pieces,
    query,
    setNames,
    studentsById,
  ]);
}
