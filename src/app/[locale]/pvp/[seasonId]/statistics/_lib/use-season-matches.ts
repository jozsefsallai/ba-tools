import { useConvex, useConvexAuth } from "convex/react";
import { useEffect, useState } from "react";
import type { SeasonMatch } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

type SeasonMatchesState = {
  matches: SeasonMatch[] | null;
  failed: boolean;
};

const LOADING: SeasonMatchesState = {
  matches: null,
  failed: false,
};

// Read once instead of subscribed to, so saving a match doesn't read the season
// again.
export function useSeasonMatches(seasonId: Id<"pvpSeason">) {
  const convex = useConvex();

  const { isAuthenticated } = useConvexAuth();

  const [state, setState] = useState(LOADING);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    let cancelled = false;

    async function load() {
      const matches: SeasonMatch[] = [];
      let cursor: string | null = null;

      do {
        const page: {
          matches: SeasonMatch[];
          isDone: boolean;
          continueCursor: string;
        } = await convex.query(api.pvp.listMatchesForStatistics, {
          seasonId,
          cursor,
        });

        if (cancelled) {
          return;
        }

        matches.push(...page.matches);
        cursor = page.isDone ? null : page.continueCursor;
      } while (cursor !== null);

      setState({
        matches,
        failed: false,
      });
    }

    load().catch((error) => {
      console.error(error);

      if (!cancelled) {
        setState({
          matches: null,
          failed: true,
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    attempt,
    convex,
    isAuthenticated,
    seasonId,
  ]);

  function retry() {
    setState(LOADING);
    setAttempt((current) => current + 1);
  }

  return {
    ...state,
    retry,
  };
}
