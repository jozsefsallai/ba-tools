"use client";

import { arrayMove } from "@dnd-kit/sortable";
import {
  type PaginatedQueryItem,
  usePaginatedQuery,
  useQuery,
} from "convex/react";
import {
  CheckIcon,
  ImagePlusIcon,
  PlusIcon,
  SearchIcon,
  Share2Icon,
  XIcon,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { PvpCombatReportImportDialog } from "@/app/[locale]/pvp/_components/pvp-combat-report-import-dialog";
import { PVPCounterVideos } from "@/app/[locale]/pvp/_components/pvp-counter-videos";
import { PVPDefenseTeamStrip } from "@/app/[locale]/pvp/_components/pvp-defense-team-strip";
import { PVPFormation } from "@/app/[locale]/pvp/_components/pvp-formation";
import { PVPOwnedStudentsSelect } from "@/app/[locale]/pvp/_components/pvp-owned-students-select";
import { PVPStatsStatus } from "@/app/[locale]/pvp/_components/pvp-stats-status";
import { emptyTeam } from "@/app/[locale]/pvp/_lib/team";
import type { PVPFormationStudentItem } from "@/app/[locale]/pvp/_lib/types";
import { ClampedNumberInput } from "@/components/common/clamped-number-input";
import { MessageBox } from "@/components/common/message-box";
import { StudentPicker } from "@/components/common/student-picker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { usePvpOwnedStudents } from "@/hooks/use-pvp-owned-students";
import { usePvpStatsFilters } from "@/hooks/use-pvp-stats-filters";
import { useStudents } from "@/hooks/use-students";
import type { Translate } from "@/i18n/types";
import { track } from "@/lib/analytics/posthog.client";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { type PvpBattleInfo, resolvePvpReportTeam } from "@/lib/pvp";
import {
  buildPvpCounterSearchHref,
  parsePvpCounterSearchParams,
} from "@/lib/pvp/counter-link";
import {
  PVP_SEASONS,
  type PVPCounterDefenseSlot,
  type PVPCounterRange,
  type PVPSeasonNumber,
} from "@/lib/types";
import { buildStudentIconUrl } from "@/lib/url";
import { cn } from "@/lib/utils";
import { api } from "~convex/api";
import type { Doc } from "~convex/dataModel";

const PAGE_SIZE = 20;

const SUCCESS_RATE_STYLES = {
  perfect: {
    card: "border-green-500/70 bg-green-500/[0.14]",
    accent: "text-green-500/70",
    divider: "border-green-500/35",
  },
  zero: {
    card: "border-red-500/70 bg-red-500/[0.14]",
    accent: "text-red-500/70",
    divider: "border-red-500/35",
  },
  high: {
    card: "border-emerald-400/40 bg-emerald-500/[0.06]",
    accent: "text-emerald-400/40",
    divider: "border-emerald-400/20",
  },
  aboveAverage: {
    card: "border-lime-400/40 bg-lime-500/[0.05]",
    accent: "text-lime-400/40",
    divider: "border-lime-400/20",
  },
  average: {
    card: "border-amber-400/40 bg-amber-500/[0.05]",
    accent: "text-amber-400/40",
    divider: "border-amber-400/20",
  },
  low: {
    card: "border-orange-400/40 bg-orange-500/[0.05]",
    accent: "text-orange-400/40",
    divider: "border-orange-400/20",
  },
  veryLow: {
    card: "border-rose-400/40 bg-rose-500/[0.05]",
    accent: "text-rose-400/40",
    divider: "border-rose-400/20",
  },
} as const;

type SubmittedSearch = {
  seasonNumber: PVPSeasonNumber;
  defenseTeam: PVPCounterDefenseSlot[];
  excludedStudentIds: string[];
};

type StudentMap = Record<string, LayoutStudent>;

type CounterResult = PaginatedQueryItem<typeof api.pvpStats.search>;

type CounterResultCardProps = {
  result: CounterResult;
  search: SubmittedSearch;
  videosKey?: string;
};

type ResultTeamProps = {
  label: string;
  accentClassName: string;
  kind: "attack" | "defense";
  team: CounterResult["attackTeam"];
  slotTooltips?: ReturnType<typeof getDefenseChangeTooltips>;
};

function getSuccessRateClasses(
  successRate: number,
  element: keyof (typeof SUCCESS_RATE_STYLES)["perfect"] = "card",
) {
  if (successRate === 1) {
    return SUCCESS_RATE_STYLES.perfect[element];
  }

  if (successRate === 0) {
    return SUCCESS_RATE_STYLES.zero[element];
  }

  if (successRate >= 0.8) {
    return SUCCESS_RATE_STYLES.high[element];
  }

  if (successRate >= 0.6) {
    return SUCCESS_RATE_STYLES.aboveAverage[element];
  }

  if (successRate >= 0.4) {
    return SUCCESS_RATE_STYLES.average[element];
  }

  if (successRate >= 0.2) {
    return SUCCESS_RATE_STYLES.low[element];
  }

  return SUCCESS_RATE_STYLES.veryLow[element];
}

function getDefenseChangeTooltips(
  criteria: PVPCounterDefenseSlot[],
  observed: Array<{
    studentId?: string;
  }>,
  t: Translate,
) {
  return criteria.map((slot, index) => {
    // Special positions are interchangeable and cannot change a defense
    if (index >= 4) {
      return undefined;
    }

    const observedStudentId = observed[index]?.studentId;
    const requestedStudentId = "studentId" in slot ? slot.studentId : undefined;

    let changed = false;

    if (requestedStudentId !== undefined) {
      changed = requestedStudentId !== observedStudentId;
    } else {
      const isEmpty =
        !Object.hasOwn(slot, "range") && !Object.hasOwn(slot, "tank");

      changed = isEmpty && observedStudentId !== undefined;
    }

    if (!changed) {
      return undefined;
    }

    if ("tank" in slot && slot.tank === true) {
      return t.rich("tools.pvp.stats.changedDefenseTank", {
        b: (chunks) => <strong>{chunks}</strong>,
      });
    }

    if ("range" in slot && slot.range !== undefined) {
      return t.rich("tools.pvp.stats.changedDefenseRange", {
        range: slot.range,
        b: (chunks) => <strong>{chunks}</strong>,
      });
    }

    return t.rich("tools.pvp.stats.changedDefenseStudent", {
      b: (chunks) => <strong>{chunks}</strong>,
    });
  });
}

function withStudentTraits(
  slot: PVPCounterDefenseSlot,
  index: number,
  studentMap: StudentMap,
): PVPCounterDefenseSlot {
  if (!("studentId" in slot) || !slot.studentId) {
    return slot;
  }

  if (index >= 4) {
    return {
      studentId: slot.studentId,
    };
  }

  const student = studentMap[slot.studentId];

  return {
    studentId: slot.studentId,
    range: student?.range,
    tank: student?.combatRole === "Tanker",
  };
}

function toEditorSlot(
  slot: PVPCounterDefenseSlot,
  studentMap: StudentMap,
): PVPFormationStudentItem {
  if ("range" in slot && slot.range !== undefined) {
    return {
      counter: {
        kind: "range",
        value: slot.range as PVPCounterRange,
      },
    };
  }

  if ("tank" in slot) {
    return {
      counter: {
        kind: "tank",
      },
    };
  }

  if ("any" in slot) {
    return {
      counter: {
        kind: "any",
      },
    };
  }

  return {
    student: slot.studentId ? studentMap[slot.studentId] : undefined,
  };
}

function toDefenseCriteria(defenseTeam: PVPFormationStudentItem[]) {
  return defenseTeam.map((item, index) => {
    if (item.counter?.kind === "range") {
      return {
        range: item.counter.value,
      };
    }

    if (item.counter?.kind === "tank") {
      return {
        tank: true as const,
      };
    }

    if (item.counter?.kind === "any") {
      return {
        any: true as const,
      };
    }

    if (item.student) {
      if (index >= 4) {
        return {
          studentId: item.student.id,
        };
      }

      return {
        studentId: item.student.id,
        range: item.student.range,
        tank: item.student.combatRole === "Tanker",
      };
    }

    return {
      studentId: undefined,
    };
  });
}

function isValidLinkedDefense(
  defenseTeam: PVPCounterDefenseSlot[],
  studentMap: StudentMap,
) {
  const ids = defenseTeam
    .map((slot) => ("studentId" in slot ? slot.studentId : undefined))
    .filter((id): id is string => Boolean(id));

  return (
    defenseTeam.length === 6 &&
    defenseTeam
      .slice(0, 4)
      .some((slot) => ("studentId" in slot ? Boolean(slot.studentId) : true)) &&
    ids.every((id) => Boolean(studentMap[id])) &&
    ids.length === new Set(ids).size
  );
}

function hasStrikerWithTraits(defenseTeam: PVPCounterDefenseSlot[]) {
  return defenseTeam.some(
    (slot, index) =>
      index < 4 &&
      "studentId" in slot &&
      Boolean(slot.studentId) &&
      typeof slot.range === "number" &&
      slot.range > 0 &&
      typeof slot.tank === "boolean",
  );
}

function getSearchKey(search: SubmittedSearch) {
  return `${search.seasonNumber}-${search.defenseTeam
    .map((item) =>
      "studentId" in item ? item.studentId : JSON.stringify(item),
    )
    .join("-")}`;
}

export function PVPStatsSearch() {
  const t = useTranslations();

  const { students, studentMap } = useStudents();

  const searchParams = useSearchParams();
  const searchParamsKey = searchParams.toString();

  const initialSearch = useMemo(() => {
    const params = new URLSearchParams(searchParamsKey);

    return parsePvpCounterSearchParams({
      season: params.get("season") ?? undefined,
      defense: params.get("defense") ?? undefined,
    });
  }, [
    searchParamsKey,
  ]);

  const {
    seasonNumber,
    setSeasonNumber,
    excludedStudentIds,
    setExcludedStudentIds,
    loaded: excludedStudentsLoaded,
  } = usePvpStatsFilters();

  const ownedStudents = usePvpOwnedStudents();
  const { unownedStudentIds, ready: ownedStudentsReady } = ownedStudents;

  const [defenseTeam, setDefenseTeam] = useState(emptyTeam);
  const [minimumWins, setMinimumWins] = useState(0);
  const [shareFeedback, setShareFeedback] = useState<"idle" | "copied">("idle");

  const [submittedSearch, setSubmittedSearch] =
    useState<SubmittedSearch | null>(null);

  const resultsRef = useRef<HTMLDivElement>(null);
  const scrollToResultsRef = useRef(false);
  const appliedInitialSearchRef = useRef<string | null>(null);

  const shareFeedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  useEffect(() => {
    return () => {
      if (shareFeedbackTimerRef.current) {
        clearTimeout(shareFeedbackTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (
      !initialSearch ||
      !excludedStudentsLoaded ||
      !ownedStudentsReady ||
      !students.length
    ) {
      return;
    }

    const key = `${initialSearch.seasonNumber}:${initialSearch.defenseTeam
      .map((slot) =>
        "studentId" in slot ? (slot.studentId ?? "") : JSON.stringify(slot),
      )
      .join(",")}`;

    if (appliedInitialSearchRef.current === key) {
      return;
    }

    appliedInitialSearchRef.current = key;

    if (!isValidLinkedDefense(initialSearch.defenseTeam, studentMap)) {
      return;
    }

    setSeasonNumber(initialSearch.seasonNumber);

    setDefenseTeam(
      initialSearch.defenseTeam.map((slot) => toEditorSlot(slot, studentMap)),
    );

    scrollToResultsRef.current = true;

    setSubmittedSearch({
      seasonNumber: initialSearch.seasonNumber,
      defenseTeam: initialSearch.defenseTeam.map((slot, index) =>
        withStudentTraits(slot, index, studentMap),
      ),
      excludedStudentIds: [
        ...excludedStudentIds,
        ...unownedStudentIds,
      ],
    });
  }, [
    excludedStudentsLoaded,
    excludedStudentIds,
    ownedStudentsReady,
    unownedStudentIds,
    initialSearch,
    studentMap,
    students.length,
  ]);

  const canSearch = defenseTeam
    .slice(0, 4)
    .some((item) => item.student || item.counter);

  const queryArgs = useMemo(
    () => submittedSearch ?? "skip",
    [
      submittedSearch,
    ],
  );

  const summary = useQuery(
    api.pvpStats.getSummary,
    excludedStudentsLoaded
      ? {
          seasonNumber,
        }
      : "skip",
  );

  const traitsStatus = useQuery(api.pvpStats.getStatus);

  const traitsUpdating =
    traitsStatus !== undefined && traitsStatus.traitsReady !== true;

  const primaryQuery = usePaginatedQuery(api.pvpStats.search, queryArgs, {
    initialNumItems: PAGE_SIZE,
  });

  const similarArgs = useMemo(() => {
    if (
      !submittedSearch ||
      traitsUpdating ||
      !hasStrikerWithTraits(submittedSearch.defenseTeam)
    ) {
      return "skip";
    }

    return {
      ...submittedSearch,
      matchMode: "similar" as const,
      excludeDefenseTeam: submittedSearch.defenseTeam,
    };
  }, [
    submittedSearch,
    traitsUpdating,
  ]);

  const similarQuery = usePaginatedQuery(api.pvpStats.search, similarArgs, {
    initialNumItems: PAGE_SIZE,
  });

  const { results, status, loadMore } = primaryQuery;
  const similarResults = similarQuery.results;

  const filteredResults = useMemo(
    () => results.filter((result) => result.wins >= minimumWins),
    [
      results,
      minimumWins,
    ],
  );

  const filteredSimilarResults = useMemo(
    () => similarResults.filter((result) => result.wins >= minimumWins),
    [
      similarResults,
      minimumWins,
    ],
  );

  const primaryResultTarget = useRef(1);
  const similarResultTarget = useRef(1);
  const similarStatus = similarQuery.status;
  const loadMoreSimilar = similarQuery.loadMore;

  useEffect(() => {
    primaryResultTarget.current = 1;
    similarResultTarget.current = 1;
  }, [
    submittedSearch,
    minimumWins,
  ]);

  useEffect(() => {
    if (
      submittedSearch &&
      status === "CanLoadMore" &&
      filteredResults.length < primaryResultTarget.current
    ) {
      loadMore(PAGE_SIZE);
    }
  }, [
    submittedSearch,
    status,
    filteredResults.length,
    loadMore,
    minimumWins,
  ]);

  useEffect(() => {
    if (
      similarArgs !== "skip" &&
      similarStatus === "CanLoadMore" &&
      filteredSimilarResults.length < similarResultTarget.current
    ) {
      loadMoreSimilar(PAGE_SIZE);
    }
  }, [
    similarArgs,
    similarStatus,
    filteredSimilarResults.length,
    loadMoreSimilar,
    minimumWins,
  ]);

  useEffect(() => {
    if (
      !scrollToResultsRef.current ||
      !submittedSearch ||
      status === "LoadingFirstPage"
    ) {
      return;
    }

    scrollToResultsRef.current = false;

    requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }, [
    submittedSearch,
    status,
  ]);

  function updateDefense(
    index: number,
    item: Partial<PVPFormationStudentItem>,
  ) {
    setDefenseTeam((current) => {
      const next = [
        ...current,
      ];

      next[index] = {
        ...next[index],
        ...item,
      };

      return next;
    });
  }

  function handleReportImported(battle: PvpBattleInfo) {
    const team = resolvePvpReportTeam(battle.enemyUnits, students);

    track("pvp_combat_report_imported", {
      source: "stats_search",
      battle_type: battle.battleType.value ?? "unknown",
      unresolved_count: team.filter((item) => item.report && !item.student)
        .length,
    });

    setDefenseTeam(
      team.map(({ student }) =>
        student
          ? {
              student,
            }
          : {},
      ),
    );

    toast.success(t("tools.pvp.stats.reportImported"), {
      position: "top-right",
    });

    if (battle.battleType.value === "DEFENSE") {
      toast.warning(t("tools.pvp.stats.reportWasDefense"), {
        position: "top-right",
      });
    }

    if (team.some((item) => item.report && !item.student)) {
      toast.warning(t("tools.pvp.stats.reportUnresolvedStudents"), {
        position: "top-right",
      });
    }
  }

  function addExcludedStudent(student: { id: string }) {
    setExcludedStudentIds((current) =>
      current.includes(student.id)
        ? current
        : [
            ...current,
            student.id,
          ],
    );
  }

  function removeExcludedStudent(studentId: string) {
    setExcludedStudentIds((current) =>
      current.filter((id) => id !== studentId),
    );
  }

  function search() {
    if (!canSearch || !ownedStudentsReady) {
      return;
    }

    scrollToResultsRef.current = true;

    const defenseTeamPayload = toDefenseCriteria(defenseTeam);

    setSubmittedSearch({
      seasonNumber,
      defenseTeam: defenseTeamPayload,
      excludedStudentIds: [
        ...excludedStudentIds,
        ...unownedStudentIds,
      ],
    });

    track("pvp_stats_searched", {
      season_number: seasonNumber,
      defense_student_ids: defenseTeamPayload.flatMap((item) =>
        "studentId" in item && item.studentId
          ? [
              item.studentId,
            ]
          : [],
      ),
      excluded_count: excludedStudentIds.length,
      unowned_excluded: ownedStudents.accountId !== null,
    });
  }

  async function shareSearch() {
    if (!canSearch) {
      return;
    }

    const target = new URL(
      buildPvpCounterSearchHref({
        seasonNumber,
        defenseTeam: toDefenseCriteria(defenseTeam),
      }),
      window.location.origin,
    );

    const shareUrl = new URL(window.location.href);
    shareUrl.search = target.search;

    try {
      await navigator.clipboard.writeText(shareUrl.toString());

      setShareFeedback("copied");

      if (shareFeedbackTimerRef.current) {
        clearTimeout(shareFeedbackTimerRef.current);
      }

      shareFeedbackTimerRef.current = setTimeout(() => {
        setShareFeedback("idle");
        shareFeedbackTimerRef.current = null;
      }, 2000);

      track("pvp_stats_link_copied", {
        season_number: seasonNumber,
      });

      toast.success(t("tools.pvp.stats.shareLinkCopied"));
    } catch (error) {
      console.error(error);
      toast.error(t("tools.pvp.stats.shareLinkCopyFailed"));
    }
  }

  function moveDefense(from: number, to: number) {
    setDefenseTeam((current) => {
      if (
        from < 0 ||
        to < 0 ||
        from >= current.length ||
        to >= current.length ||
        from < 4 !== to < 4
      ) {
        return current;
      }

      return arrayMove(current, from, to);
    });
  }

  function clearExclusionsAndSearch() {
    if (!canSearch) {
      return;
    }

    scrollToResultsRef.current = true;
    setExcludedStudentIds([]);
    ownedStudents.setAccountId(null);

    setSubmittedSearch({
      seasonNumber,
      defenseTeam: toDefenseCriteria(defenseTeam),
      excludedStudentIds: [],
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold">{t("tools.pvp.stats.title")}</h1>

          <p className="text-muted-foreground">
            {t("tools.pvp.stats.description")}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">
            {t("tools.pvp.stats.season")}
          </span>

          <Select
            value={seasonNumber.toString()}
            onValueChange={(value) =>
              setSeasonNumber(Number(value) as PVPSeasonNumber)
            }
          >
            <SelectTrigger className="w-24">
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              {PVP_SEASONS.map((season) => (
                <SelectItem key={season} value={season.toString()}>
                  {season}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <PVPStatsStatus />

      <div className="rounded-lg border bg-card/50 p-4">
        {summary ? (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="text-2xl font-semibold tabular-nums">
                  {summary.clears.toLocaleString()}
                </div>

                <div className="text-sm font-medium">
                  {t("tools.pvp.stats.attackWins")}
                </div>
              </div>

              <div>
                <div className="text-2xl font-semibold tabular-nums">
                  {summary.totalMatches.toLocaleString()}
                </div>

                <div className="text-sm font-medium">
                  {t("tools.pvp.stats.recordedMatches")}
                </div>
              </div>
            </div>

            <p className="mt-3 text-xs text-muted-foreground">
              {t("tools.pvp.stats.databaseSummaryNote")}
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
        )}
      </div>

      <Card>
        <CardHeader className="max-md:grid-cols-1!">
          <CardTitle>{t("tools.pvp.stats.defenseTeam")}</CardTitle>

          <p className="text-sm text-muted-foreground">
            {t("tools.pvp.stats.exactDefenseHint")}
          </p>

          <CardAction className="max-md:col-start-1 max-md:row-span-1 max-md:row-start-3 max-md:mt-2 max-md:justify-self-start">
            <PvpCombatReportImportDialog
              recognizeOpponentName={false}
              onImported={handleReportImported}
            >
              {(open) => (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={open}
                >
                  <ImagePlusIcon />
                  {t("tools.pvp.reportImport.title")}
                </Button>
              )}
            </PvpCombatReportImportDialog>
          </CardAction>
        </CardHeader>

        <CardContent>
          <PVPDefenseTeamStrip
            formation={defenseTeam}
            students={students}
            onUpdate={updateDefense}
            onMove={moveDefense}
            searchMode
          />

          {!canSearch && (
            <p className="mt-4 text-sm text-muted-foreground">
              {t("tools.pvp.stats.minimumStriker")}
            </p>
          )}

          <div className="mt-6 flex flex-col gap-3">
            <div className="text-sm font-medium">
              {t("tools.pvp.stats.excludeStudents")}
            </div>

            <div className="flex flex-wrap gap-2">
              {excludedStudentIds.map((studentId) => {
                const student = studentMap[studentId];

                if (!student) {
                  return null;
                }

                return (
                  <Badge
                    key={studentId}
                    variant="secondary"
                    className="gap-1.5 py-1 pl-1 pr-1.5"
                  >
                    <img
                      src={buildStudentIconUrl(student)}
                      alt=""
                      className="size-6 rounded-md object-cover"
                    />

                    <span>{student.name}</span>

                    <button
                      type="button"
                      className="rounded-full p-0.5 hover:bg-background/20"
                      aria-label={`${t("tools.pvp.stats.removeExcludedStudent")}: ${student.name}`}
                      onClick={() => removeExcludedStudent(studentId)}
                    >
                      <XIcon className="size-4" />
                    </button>
                  </Badge>
                );
              })}
            </div>

            <StudentPicker
              students={students.filter(
                (student) => !excludedStudentIds.includes(student.id),
              )}
              onStudentSelected={addExcludedStudent}
              placeholder={t("tools.pvp.stats.excludeStudentPlaceholder")}
            >
              <Button type="button" variant="outline" className="w-fit">
                <PlusIcon />
                {t("tools.pvp.stats.addExcludedStudent")}
              </Button>
            </StudentPicker>
          </div>

          <PVPOwnedStudentsSelect filter={ownedStudents} />

          <div className="mt-5 flex items-center gap-3">
            <label htmlFor="pvp-minimum-wins" className="text-sm font-medium">
              {t("tools.pvp.stats.minimumWins")}
            </label>

            <ClampedNumberInput
              id="pvp-minimum-wins"
              min={0}
              emptyValue={0}
              className="w-24"
              value={minimumWins}
              onValueChange={setMinimumWins}
            />
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <Button
              disabled={!canSearch || !ownedStudentsReady}
              onClick={search}
            >
              <SearchIcon />
              {t("tools.pvp.stats.search")}
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={!canSearch}
              onClick={() => void shareSearch()}
            >
              {shareFeedback === "copied" ? <CheckIcon /> : <Share2Icon />}

              {shareFeedback === "copied"
                ? t("tools.pvp.stats.shareCopied")
                : t("tools.pvp.stats.share")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div ref={resultsRef} className="scroll-mt-6 flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">
            {t("tools.pvp.stats.exactResults")}
          </h2>

          <p className="text-sm text-muted-foreground">
            {t("tools.pvp.stats.exactResultsDescription")}
          </p>
        </div>

        {submittedSearch &&
          (status === "LoadingFirstPage" || status === "LoadingMore") && (
            <MessageBox>{t("common.loading")}</MessageBox>
          )}

        {submittedSearch && status === "Exhausted" && results.length === 0 && (
          <MessageBox>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{t("tools.pvp.stats.noResults")}</span>

              {submittedSearch.excludedStudentIds.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={clearExclusionsAndSearch}
                >
                  {t("tools.pvp.stats.clearExclusionsAndSearch")}
                </Button>
              )}
            </div>
          </MessageBox>
        )}

        {submittedSearch &&
          status === "Exhausted" &&
          results.length > 0 &&
          filteredResults.length === 0 && (
            <MessageBox>
              {t("tools.pvp.stats.noMinimumWinsResults", {
                wins: minimumWins,
              })}
            </MessageBox>
          )}

        {submittedSearch &&
          filteredResults.map((result, index) => (
            <CounterResultCard
              key={`${result.matchupId}-${index}`}
              result={result}
              search={submittedSearch}
              videosKey={getSearchKey(submittedSearch)}
            />
          ))}

        {submittedSearch &&
          status === "CanLoadMore" &&
          filteredResults.length > 0 && (
            <Button
              variant="outline"
              onClick={() => {
                primaryResultTarget.current = filteredResults.length + 1;
                loadMore(PAGE_SIZE);
              }}
            >
              {t("tools.pvp.stats.loadMoreExact")}
            </Button>
          )}

        <div className="mt-6 flex flex-col gap-1 border-t pt-6">
          <h2 className="text-lg font-semibold">
            {t("tools.pvp.stats.similarResults")}
          </h2>

          <p className="text-sm text-muted-foreground">
            {t("tools.pvp.stats.similarResultsDescription")}
          </p>
        </div>

        {submittedSearch && similarArgs === "skip" && (
          <MessageBox>
            {traitsUpdating
              ? t("tools.pvp.stats.status.traitsUpdating")
              : t("tools.pvp.stats.similarRequiresStudent")}
          </MessageBox>
        )}

        {submittedSearch &&
          filteredSimilarResults.map((result, index) => (
            <CounterResultCard
              key={`similar-${result.matchupId}-${index}`}
              result={result}
              search={submittedSearch}
            />
          ))}

        {submittedSearch &&
          similarStatus === "Exhausted" &&
          similarResults.length > 0 &&
          filteredSimilarResults.length === 0 && (
            <MessageBox>
              {t("tools.pvp.stats.noMinimumWinsResults", {
                wins: minimumWins,
              })}
            </MessageBox>
          )}

        {submittedSearch &&
          (similarStatus === "LoadingFirstPage" ||
            similarStatus === "LoadingMore") &&
          similarArgs !== "skip" && (
            <MessageBox>{t("common.loading")}</MessageBox>
          )}

        {submittedSearch &&
          similarStatus === "Exhausted" &&
          similarResults.length === 0 &&
          similarArgs !== "skip" && (
            <MessageBox>{t("tools.pvp.stats.noSimilarResults")}</MessageBox>
          )}

        {submittedSearch &&
          similarArgs !== "skip" &&
          similarStatus === "CanLoadMore" &&
          filteredSimilarResults.length > 0 && (
            <Button
              variant="outline"
              onClick={() => {
                similarResultTarget.current = filteredSimilarResults.length + 1;
                loadMoreSimilar(PAGE_SIZE);
              }}
            >
              {t("tools.pvp.stats.loadMoreSimilar")}
            </Button>
          )}
      </div>
    </div>
  );
}

function ResultTeam({
  label,
  accentClassName,
  kind,
  team,
  slotTooltips,
}: ResultTeamProps) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div
        className={cn(
          "text-xs font-semibold uppercase tracking-wide",
          accentClassName,
        )}
      >
        {label}
      </div>

      <PVPFormation
        name={label}
        kind={kind}
        result={kind === "attack" ? "win" : "loss"}
        formation={team as Doc<"pvpMatchRecord">["ownTeam"]}
        slotTooltips={slotTooltips}
        damageChartOpen={false}
        highestDamage={0}
        showHeader={false}
      />
    </div>
  );
}

function CounterResultCard({
  result,
  search,
  videosKey,
}: CounterResultCardProps) {
  const t = useTranslations();

  const accentClassName = getSuccessRateClasses(result.successRate, "accent");

  return (
    <Card
      className={cn(
        "gap-0 border-l-2 py-3",
        getSuccessRateClasses(result.successRate),
      )}
    >
      <CardContent className="flex flex-wrap items-center justify-between gap-4 px-4 py-0 sm:px-5">
        <div className="flex flex-wrap items-start gap-8">
          <ResultTeam
            label={t("tools.pvp.stats.attackTeam")}
            accentClassName={accentClassName}
            kind="attack"
            team={result.attackTeam}
          />

          <ResultTeam
            label={t("tools.pvp.stats.observedDefense")}
            accentClassName={accentClassName}
            kind="defense"
            team={result.defenseTeam}
            slotTooltips={getDefenseChangeTooltips(
              search.defenseTeam,
              result.defenseTeam,
              t,
            )}
          />
        </div>

        <div className="text-right">
          <div className="text-2xl font-bold">
            {(result.successRate * 100).toFixed(1)}%
          </div>

          <div className="text-sm text-muted-foreground">
            {t("tools.pvp.stats.record", {
              wins: result.wins,
              losses: result.losses,
              total: result.total,
            })}
          </div>
        </div>

        <PVPCounterVideos
          key={videosKey}
          seasonNumber={search.seasonNumber}
          attackTeam={result.attackTeam}
          defenseTeam={result.defenseTeam}
          dividerClassName={getSuccessRateClasses(
            result.successRate,
            "divider",
          )}
        />
      </CardContent>
    </Card>
  );
}
