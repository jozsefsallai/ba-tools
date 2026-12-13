import { commandScore } from "@/lib/text-score";

export const STUDENT_FUZZY_SCORE_THRESHOLD = 0.15;

type FuzzySearchCandidate = {
  id: string;
  name: string;
  searchTags: string[];
};

type FuzzyNameQueryResult<T> = {
  ordered: T[];
  primaryScores: Map<string, number>;
  secondaryScores: Map<string, number>;
};

export function normalizeStudentSearchQuery(query: string): string {
  return query
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function swapStudentSearchQueryOnFirstSpace(
  query: string,
): string | null {
  const trimmed = query.trim();
  const space = trimmed.indexOf(" ");

  if (space <= 0 || space >= trimmed.length - 1) {
    return null;
  }

  const first = trimmed.slice(0, space).trim();
  const rest = trimmed.slice(space + 1).trim();

  if (!first || !rest) {
    return null;
  }

  const swapped = `${rest} ${first}`;

  if (swapped === trimmed) {
    return null;
  }

  return swapped;
}

/** The candidates scoring above the threshold, best first, then by name. */
function rankByScore<T extends FuzzySearchCandidate>(
  candidates: T[],
  query: string,
  scoreThreshold: number,
) {
  const scores = new Map<string, number>();

  for (const candidate of candidates) {
    const score = commandScore(candidate.name, query, candidate.searchTags);

    if (score > scoreThreshold) {
      scores.set(candidate.id, score);
    }
  }

  const ranked = candidates
    .filter((candidate) => scores.has(candidate.id))
    .sort((a, b) => {
      const scoreA = scores.get(a.id) ?? 0;
      const scoreB = scores.get(b.id) ?? 0;

      if (scoreA === scoreB) {
        return a.name.localeCompare(b.name);
      }

      return scoreB - scoreA;
    });

  return {
    ranked,
    scores,
  };
}

/**
 * Matches the query as typed first, then with its first word moved to the end,
 * so "swimsuit hoshino" finds "Hoshino (Swimsuit)".
 */
export function orderStudentsByFuzzyNameQuery<T extends FuzzySearchCandidate>(
  candidates: T[],
  searchInput: string,
  scoreThreshold = STUDENT_FUZZY_SCORE_THRESHOLD,
): FuzzyNameQueryResult<T> {
  const trimmed = normalizeStudentSearchQuery(searchInput);

  const primary = rankByScore(candidates, trimmed, scoreThreshold);

  const swappedQuery = swapStudentSearchQueryOnFirstSpace(trimmed);

  const secondary =
    swappedQuery != null
      ? rankByScore(
          candidates.filter((s) => !primary.scores.has(s.id)),
          swappedQuery,
          scoreThreshold,
        )
      : {
          ranked: [],
          scores: new Map<string, number>(),
        };

  return {
    ordered: [
      ...primary.ranked,
      ...secondary.ranked,
    ],
    primaryScores: primary.scores,
    secondaryScores: secondary.scores,
  };
}
