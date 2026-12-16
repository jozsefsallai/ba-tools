import { useConvex } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useState } from "react";
import type { VisibleStudents } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/hidden-teams";
import type { PVPSeasonNumber } from "@/lib/types";
import { api } from "~convex/api";

type PublicHiddenTeamsOptions = {
  students: VisibleStudents;
  seasonNumber: PVPSeasonNumber | undefined;
  enabled: boolean;
};

type LoadedReport = {
  key: string;
  report: FunctionReturnType<typeof api.pvpStats.getHiddenTeams>;
};

export function usePublicHiddenTeams({
  students,
  seasonNumber,
  enabled,
}: PublicHiddenTeamsOptions) {
  const convex = useConvex();

  const [loaded, setLoaded] = useState<LoadedReport | null>(null);
  const [failed, setFailed] = useState(false);

  const [frontStudentId, special, otherSpecial] = students;

  const key = [
    seasonNumber,
    ...students,
  ].join();

  useEffect(() => {
    if (!enabled || !seasonNumber || !frontStudentId) {
      return;
    }

    let cancelled = false;

    setFailed(false);

    convex
      .query(api.pvpStats.getHiddenTeams, {
        seasonNumber,
        frontStudentId,
        specialStudentIds: [
          special,
          otherSpecial,
        ].filter((studentId) => studentId !== null),
      })
      .then((report) => {
        if (!cancelled) {
          setLoaded({
            key,
            report,
          });
        }
      })
      .catch((error) => {
        console.error(error);

        if (!cancelled) {
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    convex,
    enabled,
    seasonNumber,
    frontStudentId,
    special,
    otherSpecial,
    key,
  ]);

  return {
    report: loaded?.key === key ? loaded.report : null,
    failed,
  };
}
