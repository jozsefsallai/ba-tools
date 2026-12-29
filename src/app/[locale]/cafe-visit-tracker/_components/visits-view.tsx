"use client";

import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import {
  ArmchairIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ImageUpIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CycleJump } from "@/app/[locale]/cafe-visit-tracker/_components/cycle-picker";
import { usePinnedStudents } from "@/app/[locale]/cafe-visit-tracker/_components/pinned-students";
import { ScreenshotImportDialog } from "@/app/[locale]/cafe-visit-tracker/_components/screenshot-import-dialog";
import {
  useCafeAccount,
  useCafeStudentAliases,
  useCycleFormatter,
  useServerStudents,
  VisitorIcons,
} from "@/app/[locale]/cafe-visit-tracker/_components/shared";
import { useCycleMutations } from "@/app/[locale]/cafe-visit-tracker/_lib/use-cycle-mutations";
import { CountdownTimer } from "@/components/common/countdown-timer";
import { EmptyState } from "@/components/common/empty-state";
import { StudentSlot } from "@/components/common/student-slot";
import { Button } from "@/components/ui/button";
import { useStudents } from "@/hooks/use-students";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/analytics/posthog.client";
import { visitorsHref } from "@/lib/cafe-planner/visitors-link";
import { CAFES, type CafeNumber, MAX_VISITORS } from "@/lib/cafe-visits/cafes";
import {
  CAFE_CYCLE_MS,
  currentCafeCycleStart,
  FIRST_CAFE_CYCLE,
} from "@/lib/cafe-visits/cycles";
import type { CafeVisitRecord } from "@/lib/cafe-visits/statistics";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { api } from "~convex/api";
import type { Doc, Id } from "~convex/dataModel";

const HISTORY_PAGE_SIZE = 30;

// A column per visitor (MAX_VISITORS), so they stay on one line on phones
const SLOT_GRID_CLASS =
  "grid max-w-98 grid-cols-5 justify-items-center gap-x-1 gap-y-2 sm:gap-x-2";

const INVITE_KINDS: Doc<"cafeInvite">["kind"][] = [
  "normal",
  "bonus",
];

type CafeVisitsViewProps = {
  accountId: Id<"cafeAccount">;
};

type CycleEditorProps = {
  accountId: Id<"cafeAccount">;
  cycleStart: number;
  students: LayoutStudent[];
};

type PlannerLinkProps = {
  studentIds: string[];
};

type CafeVisitorsProps = {
  accountId: Id<"cafeAccount">;
  cafe: CafeNumber;
  cycleStart: number;
  visit: Doc<"cafeVisit"> | undefined;
  otherCafeIds: string[];
  students: LayoutStudent[];
  loading: boolean;
};

type CafeInvitesProps = {
  accountId: Id<"cafeAccount">;
  cafe: CafeNumber;
  cycleStart: number;
  invites: Doc<"cafeInvite">[];
  students: LayoutStudent[];
  loading: boolean;
};

type HistoryRow = {
  cycleStart: number;
  visits: Partial<Record<CafeNumber, Doc<"cafeVisit">>>;
};

type VisitHistoryProps = {
  accountId: Id<"cafeAccount">;
  selectedCycle: number;
  onSelect: (cycleStart: number) => void;
};

function groupByCycle(visits: Doc<"cafeVisit">[]) {
  const rows = new Map<number, HistoryRow>();

  for (const visit of visits) {
    const row = rows.get(visit.cycleStart) ?? {
      cycleStart: visit.cycleStart,
      visits: {},
    };

    row.visits[visit.cafe] = visit;
    rows.set(visit.cycleStart, row);
  }

  return [
    ...rows.values(),
  ].sort((a, b) => b.cycleStart - a.cycleStart);
}

export function CafeVisitsView({ accountId }: CafeVisitsViewProps) {
  const t = useTranslations();

  const account = useCafeAccount(accountId);

  const saveVisits = useMutation(api.cafeVisits.saveVisits);

  const [currentCycle, setCurrentCycle] = useState(currentCafeCycleStart);
  const [selectedCycle, setSelectedCycle] = useState(currentCycle);
  const [importOpen, setImportOpen] = useState(false);

  const students = useServerStudents(account?.gameServer ?? "JP");

  const nextCycle = useMemo(
    () => new Date(currentCycle + CAFE_CYCLE_MS),
    [
      currentCycle,
    ],
  );

  if (!account) {
    return null;
  }

  function handleCycleEnded() {
    const next = currentCafeCycleStart();

    // The timer keeps the callback it started with, so `selectedCycle` is stale
    setSelectedCycle((selected) =>
      selected === currentCycle ? next : selected,
    );

    setCurrentCycle(next);
  }

  async function handleImport(entries: CafeVisitRecord[]) {
    try {
      await saveVisits({
        cafeAccountId: accountId,
        visits: entries,
      });

      const cycles = new Set(entries.map((entry) => entry.cycleStart)).size;

      track("cafe_visits_saved", {
        source: "screenshot",
        cycles,
      });

      toast.success(
        t("tools.cafeVisitTracker.toasts.imported", {
          count: entries.length,
        }),
      );

      setImportOpen(false);
    } catch (error) {
      console.error(error);
      toast.error(t("tools.cafeVisitTracker.toasts.importFailed"));
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("tools.cafeVisitTracker.previousCycle")}
            disabled={selectedCycle <= FIRST_CAFE_CYCLE}
            onClick={() => setSelectedCycle(selectedCycle - CAFE_CYCLE_MS)}
          >
            <ChevronLeftIcon />
          </Button>

          <CycleJump
            value={selectedCycle}
            current={currentCycle}
            onChange={setSelectedCycle}
          />

          <Button
            variant="ghost"
            size="icon"
            aria-label={t("tools.cafeVisitTracker.nextCycle")}
            disabled={selectedCycle >= currentCycle}
            onClick={() => setSelectedCycle(selectedCycle + CAFE_CYCLE_MS)}
          >
            <ChevronRightIcon />
          </Button>

          {selectedCycle !== currentCycle && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedCycle(currentCycle)}
            >
              {t("tools.cafeVisitTracker.backToCurrent")}
            </Button>
          )}
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {t("tools.cafeVisitTracker.nextVisitIn")}

            <CountdownTimer
              targetTime={nextCycle}
              onComplete={handleCycleEnded}
              className="font-nexon-football-gothic text-foreground"
            />
          </div>

          <Button onClick={() => setImportOpen(true)}>
            <ImageUpIcon />
            {t("tools.cafeVisitTracker.importScreenshots")}
          </Button>
        </div>
      </div>

      <CycleEditor
        key={selectedCycle}
        accountId={accountId}
        cycleStart={selectedCycle}
        students={students}
      />

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">{t("tools.cafeVisitTracker.history")}</h2>

        <VisitHistory
          accountId={accountId}
          selectedCycle={selectedCycle}
          onSelect={(cycleStart) => {
            setSelectedCycle(cycleStart);
            window.scrollTo({
              top: 0,
              behavior: "smooth",
            });
          }}
        />
      </section>

      <ScreenshotImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        students={students}
        onImport={handleImport}
      />
    </div>
  );
}

function CycleEditor({ accountId, cycleStart, students }: CycleEditorProps) {
  const t = useTranslations();

  const cycle = useQuery(api.cafeVisits.getCycle, {
    accountId,
    cycleStart,
  });

  // Empty, disabled slots while the cycle loads keep the layout in place
  const loading = cycle === undefined;
  const cycleVisits = cycle?.visits ?? [];
  const dayInvites = cycle?.invites ?? [];

  return (
    <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
      {CAFES.map((cafe) => {
        const visit = cycleVisits.find((entry) => entry.cafe === cafe);

        const otherCafeIds = cycleVisits
          .filter((entry) => entry.cafe !== cafe)
          .flatMap((entry) => entry.studentIds);

        const invites = dayInvites.filter((invite) => invite.cafe === cafe);

        return (
          <section key={cafe} className="flex flex-col gap-4 border-t pt-4">
            <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">
                {t("tools.cafeVisitTracker.cafeNumber", {
                  number: cafe,
                })}
              </h2>

              <PlannerLink
                studentIds={[
                  ...(visit?.studentIds ?? []),
                  ...invites
                    .filter((invite) => invite.cycleStart === cycleStart)
                    .map((invite) => invite.studentId),
                ]}
              />
            </div>

            <CafeVisitors
              accountId={accountId}
              cafe={cafe}
              cycleStart={cycleStart}
              visit={visit}
              otherCafeIds={otherCafeIds}
              students={students}
              loading={loading}
            />

            <CafeInvites
              accountId={accountId}
              cafe={cafe}
              cycleStart={cycleStart}
              invites={invites}
              students={students}
              loading={loading}
            />
          </section>
        );
      })}
    </div>
  );
}

function PlannerLink({ studentIds }: PlannerLinkProps) {
  const t = useTranslations();

  const { studentMap } = useStudents();

  const aliases = useCafeStudentAliases();

  // Visitors can be invited to the same cafe too
  const characterIds = [
    ...new Set(
      studentIds.flatMap(
        (id) => studentMap[aliases.get(id) ?? id]?.schaleDbId ?? [],
      ),
    ),
  ];

  if (characterIds.length === 0) {
    return null;
  }

  return (
    <Button asChild size="sm" variant="outline">
      <Link href={visitorsHref(characterIds)}>
        <ArmchairIcon />
        {t("tools.cafeVisitTracker.openInPlanner")}
      </Link>
    </Button>
  );
}

function CafeVisitors({
  accountId,
  cafe,
  cycleStart,
  visit,
  otherCafeIds,
  students,
  loading,
}: CafeVisitorsProps) {
  const t = useTranslations();

  const { saveVisits, clearVisit } = useCycleMutations();

  const studentIds = visit?.studentIds ?? [];

  const available = students.filter(
    (student) =>
      !studentIds.includes(student.id) && !otherCafeIds.includes(student.id),
  );

  async function save(next: string[]) {
    try {
      if (next.length > 0) {
        await saveVisits({
          cafeAccountId: accountId,
          visits: [
            {
              cafe,
              cycleStart,
              studentIds: next,
            },
          ],
        });

        if (!visit) {
          track("cafe_visits_saved", {
            source: "manual",
            cycles: 1,
          });
        }
      } else if (visit) {
        await clearVisit({
          cafeAccountId: accountId,
          cafe,
          cycleStart,
        });
      }
    } catch (error) {
      console.error(error);
      toast.error(t("tools.cafeVisitTracker.toasts.visitSaveFailed"));
    }
  }

  function handleSelect(index: number, studentId: string) {
    const next = [
      ...studentIds,
    ];

    next[index] = studentId;

    void save(next);
  }

  function handleClear(index: number) {
    void save(studentIds.filter((_, entry) => entry !== index));
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm text-muted-foreground">
        {t("tools.cafeVisitTracker.visitors")}
      </span>

      <div className={SLOT_GRID_CLASS}>
        {Array.from(
          {
            length: MAX_VISITORS,
          },
          (_, index) => (
            <StudentSlot
              key={index}
              studentId={studentIds[index] ?? null}
              students={available}
              label={t("tools.cafeVisitTracker.emptySlot")}
              searchPlaceholder={t("tools.cafeVisitTracker.searchStudent")}
              clearLabel={(name) =>
                t("tools.cafeVisitTracker.removeStudent", {
                  name,
                })
              }
              disabled={loading || index > studentIds.length}
              onSelect={(studentId) => handleSelect(index, studentId)}
              onClear={() => handleClear(index)}
            />
          ),
        )}
      </div>
    </div>
  );
}

function CafeInvites({
  accountId,
  cafe,
  cycleStart,
  invites,
  students,
  loading,
}: CafeInvitesProps) {
  const t = useTranslations();

  const { saveInvite, clearInvite } = useCycleMutations();

  const usedInOtherCycle = invites.some(
    (invite) => invite.cycleStart !== cycleStart,
  );

  async function handleSelect(
    kind: Doc<"cafeInvite">["kind"],
    studentId: string,
  ) {
    try {
      await saveInvite({
        cafeAccountId: accountId,
        cafe,
        kind,
        cycleStart,
        studentId,
      });

      track("cafe_invite_saved", {
        kind,
      });
    } catch (error) {
      console.error(error);
      toast.error(t("tools.cafeVisitTracker.toasts.inviteSaveFailed"));
    }
  }

  async function handleClear(kind: Doc<"cafeInvite">["kind"]) {
    try {
      await clearInvite({
        cafeAccountId: accountId,
        cafe,
        kind,
        cycleStart,
      });
    } catch (error) {
      console.error(error);
      toast.error(t("tools.cafeVisitTracker.toasts.inviteSaveFailed"));
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm text-muted-foreground">
        {t("tools.cafeVisitTracker.invites")}
      </span>

      <div className={SLOT_GRID_CLASS}>
        {INVITE_KINDS.map((kind) => {
          const invite = invites.find((entry) => entry.kind === kind);

          return (
            <StudentSlot
              key={kind}
              studentId={invite?.studentId ?? null}
              students={students}
              label={t(`tools.cafeVisitTracker.inviteKinds.${kind}`)}
              searchPlaceholder={t("tools.cafeVisitTracker.searchStudent")}
              clearLabel={(name) =>
                t("tools.cafeVisitTracker.removeStudent", {
                  name,
                })
              }
              disabled={
                loading ||
                (invite !== undefined && invite.cycleStart !== cycleStart)
              }
              onSelect={(studentId) => handleSelect(kind, studentId)}
              onClear={() => handleClear(kind)}
            />
          );
        })}
      </div>

      {usedInOtherCycle && (
        <p className="text-xs text-muted-foreground">
          {t("tools.cafeVisitTracker.inviteOtherCycle")}
        </p>
      )}
    </div>
  );
}

function VisitHistory({
  accountId,
  selectedCycle,
  onSelect,
}: VisitHistoryProps) {
  const t = useTranslations();

  const formatCycle = useCycleFormatter();
  const { pinnedIds } = usePinnedStudents(accountId);

  // A cycle has a visit per cafe, so a page holds about HISTORY_PAGE_SIZE cycles
  const { results, status, loadMore } = usePaginatedQuery(
    api.cafeVisits.listVisits,
    {
      accountId,
    },
    {
      initialNumItems: HISTORY_PAGE_SIZE * CAFES.length,
    },
  );

  const rows = useMemo(
    () => groupByCycle(results),
    [
      results,
    ],
  );

  if (status === "LoadingFirstPage") {
    return null;
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        title={t("tools.cafeVisitTracker.noVisits")}
        description={t("tools.cafeVisitTracker.noVisitsHint")}
      />
    );
  }

  return (
    <div className="flex flex-col">
      {pinnedIds.length > 0 && (
        <p className="mb-3 text-sm text-muted-foreground">
          {t("tools.cafeVisitTracker.pins.historyHint")}
        </p>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-6 border-b pb-2 text-xs text-muted-foreground max-md:hidden">
        <span>{t("tools.cafeVisitTracker.cycle")}</span>

        {CAFES.map((cafe) => (
          <span key={cafe} className="w-[13.5rem]">
            {t("tools.cafeVisitTracker.cafeNumber", {
              number: cafe,
            })}
          </span>
        ))}
      </div>

      {rows.map((row) => (
        <button
          key={row.cycleStart}
          type="button"
          onClick={() => onSelect(row.cycleStart)}
          aria-current={row.cycleStart === selectedCycle}
          className="grid items-center gap-x-6 gap-y-2 border-b py-2 text-left transition-colors hover:bg-accent aria-[current=true]:bg-accent/60 md:grid-cols-[minmax(0,1fr)_auto_auto]"
        >
          <span className="text-sm">{formatCycle(row.cycleStart)}</span>

          {CAFES.map((cafe) => (
            <VisitorIcons
              key={cafe}
              studentIds={row.visits[cafe]?.studentIds ?? []}
              slots={MAX_VISITORS}
              highlightedIds={pinnedIds}
              className="w-[13.5rem]"
            />
          ))}
        </button>
      ))}

      {status !== "Exhausted" && (
        <Button
          variant="ghost"
          className="mt-2 self-center"
          disabled={status !== "CanLoadMore"}
          onClick={() => loadMore(HISTORY_PAGE_SIZE * CAFES.length)}
        >
          {t("tools.cafeVisitTracker.showMore")}
        </Button>
      )}
    </div>
  );
}
