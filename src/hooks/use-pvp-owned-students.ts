"use client";

import { useConvexAuth } from "convex/react";
import { useEffect, useMemo, useState } from "react";
import { useGameAccounts } from "@/hooks/use-game-accounts";
import { useStudents } from "@/hooks/use-students";
import { useQueryWithStatus } from "@/lib/convex";
import {
  readPvpOwnedAccount,
  writePvpOwnedAccount,
} from "@/lib/pvp/stats-filters";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

export function usePvpOwnedStudents() {
  const { students } = useStudents();

  const { isAuthenticated, isLoading: authLoading } = useConvexAuth();

  const { accounts } = useGameAccounts();

  const rosterQuery = useQueryWithStatus(
    api.roster.getOwn,
    isAuthenticated ? {} : "skip",
  );

  const [savedAccountId, setSavedAccountId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  // An account without students would exclude everyone
  const rosters = useMemo(
    () =>
      rosterQuery.data?.filter(
        ({ gameAccountId, students }) => gameAccountId && students.length > 0,
      ),
    [
      rosterQuery.data,
    ],
  );

  const roster = rosters?.find(
    ({ gameAccountId }) => gameAccountId === savedAccountId,
  );

  const unownedStudentIds = useMemo(() => {
    if (!roster) {
      return [];
    }

    const owned = new Set(roster.students.map(({ studentId }) => studentId));

    return students.filter(({ id }) => !owned.has(id)).map(({ id }) => id);
  }, [
    roster,
    students,
  ]);

  useEffect(() => {
    setSavedAccountId(readPvpOwnedAccount());
    setLoaded(true);
  }, []);

  function setAccountId(id: Id<"gameAccount"> | null) {
    setSavedAccountId(id);
    writePvpOwnedAccount(id);
  }

  const rosterPending =
    authLoading || (isAuthenticated && rosterQuery.status === "pending");

  return {
    isAuthenticated,
    accounts,
    rosters,
    failed: rosterQuery.status === "error",
    accountId: roster?.gameAccountId ?? null,
    setAccountId,
    unownedStudentIds,
    ready: loaded && (savedAccountId === null || !rosterPending),
  };
}
