"use client";

import { useMutation } from "convex/react";
import { LoaderCircleIcon, SaveIcon, TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import type { RosterItem } from "@/app/[locale]/rosters/(own)/_components/roster-item-editor";
import {
  savedRosterItems,
  updateSavedStudents,
} from "@/app/[locale]/rosters/(own)/_lib/roster-items";
import {
  RosterScanGuide,
  RosterScanInstructions,
} from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_components/roster-scan-guide";
import {
  ScannedStudentCard,
  type ScannedStudentCardProps,
} from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_components/scanned-student-card";
import {
  isFromServer,
  type RosterReading,
  type ScannedStudent,
  type ScanStatus,
  toScannedStudents,
} from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scanned-students";
import {
  isUnreadable,
  useRosterScan,
} from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/use-roster-scan";
import { ChoiceToggle } from "@/components/common/choice-toggle";
import { SearchBar } from "@/components/common/list-controls";
import { MessageBox } from "@/components/common/message-box";
import { ScanInput } from "@/components/common/scan-input";
import { ScreenshotViewer } from "@/components/common/screenshot-viewer";
import { VideoWarnings } from "@/components/common/video-warnings";
import { VirtualGrid } from "@/components/common/virtual-grid";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { SaveDialog } from "@/components/dialogs/save-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useNavigationGuard } from "@/hooks/use-navigation-guard";
import { useStudents } from "@/hooks/use-students";
import { useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics/posthog.client";
import { revalidateRosterPublicCache } from "@/lib/cache";
import { useQueryWithStatus } from "@/lib/convex";
import { lacksWeapon } from "@/lib/roster-scan/weapon";
import { orderStudentsByFuzzyNameQuery } from "@/lib/student-search-query";
import { ROSTER_EXCLUDED_DEV_NAME } from "@/lib/student-utils";
import { GAME_SERVER_NAMES } from "@/lib/types";
import { api } from "~convex/api";
import type { Doc, Id } from "~convex/dataModel";

const MIN_CARD_WIDTH = 304;

const STATUS_FILTERS = [
  "all",
  "new",
  "changed",
  "unchanged",
] as const;

type StatusFilter = (typeof STATUS_FILTERS)[number];

type KnownStudent = ScannedStudent & {
  item: RosterItem;
};

type CardProps = Omit<ScannedStudentCardProps, "scanned">;

type StudentListProps = CardProps & {
  scannedStudents: ScannedStudent[];
};

type SavePanelProps = {
  roster: Doc<"roster">;
  toSave: KnownStudent[];
  toCheck: number;
  canSave: boolean;
  saving: boolean;
  onSave: () => void;
};

function hasStudent(scanned: ScannedStudent): scanned is KnownStudent {
  return scanned.item !== null;
}

function countStatus(scannedStudents: ScannedStudent[], status: ScanStatus) {
  return scannedStudents.filter((scanned) => scanned.status === status).length;
}

function CheckList({ scannedStudents, ...cardProps }: StudentListProps) {
  const t = useTranslations();

  // Five stars without a weapon can't be right, so each has to be looked at
  const known = scannedStudents.filter(hasStudent);
  const confirmable = known.filter(({ item }) => !lacksWeapon(item));
  const withoutWeapon = known.length - confirmable.length;

  const hasRecorded = scannedStudents.some(({ reading }) => reading.video);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="flex flex-col gap-1">
          <h2 className="font-semibold">
            {t("tools.roster.scan.check.title", {
              count: scannedStudents.length,
            })}
          </h2>

          <p className="text-muted-foreground text-sm">
            {t("tools.roster.scan.check.description")}
          </p>

          {hasRecorded && (
            <p className="text-muted-foreground text-sm">
              {t("tools.roster.scan.check.recording")}
            </p>
          )}

          {withoutWeapon > 0 && (
            <p className="text-muted-foreground text-sm">
              {t("tools.roster.scan.check.weapons", {
                count: withoutWeapon,
              })}
            </p>
          )}
        </div>

        {confirmable.length > 1 && (
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              cardProps.onConfirm(confirmable.map(({ reading }) => reading.id))
            }
          >
            {t("tools.roster.scan.check.confirmAll")}
          </Button>
        )}
      </div>

      <VirtualGrid
        items={scannedStudents}
        getKey={({ reading }) => reading.id}
        minItemWidth={MIN_CARD_WIDTH}
        renderItem={(scanned) => (
          <ScannedStudentCard scanned={scanned} {...cardProps} />
        )}
      />
    </section>
  );
}

function StudentList({ scannedStudents, ...cardProps }: StudentListProps) {
  const t = useTranslations();

  const [filter, setFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");

  const listed = useMemo(() => {
    const known = scannedStudents.filter(
      (scanned) => filter === "all" || scanned.scannedStatus === filter,
    );

    const query = search.trim();

    if (!query) {
      return known;
    }

    const byStudent = new Map(
      known.filter(hasStudent).map((scanned) => [
        scanned.item.student.id,
        scanned,
      ]),
    );

    return orderStudentsByFuzzyNameQuery(
      [
        ...byStudent.values(),
      ].map(({ item }) => item.student),
      query,
    ).ordered.flatMap(({ id }) => byStudent.get(id) ?? []);
  }, [
    scannedStudents,
    filter,
    search,
  ]);

  function filterLabel(option: StatusFilter) {
    const count =
      option === "all"
        ? scannedStudents.length
        : scannedStudents.filter((scanned) => scanned.scannedStatus === option)
            .length;

    return `${t(`tools.roster.scan.status.${option}`)} ${count}`;
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="font-semibold">
          {t("tools.roster.scan.results.title")}
        </h2>

        <ChoiceToggle
          label={t("tools.roster.scan.results.filter")}
          value={filter}
          options={STATUS_FILTERS.map((option) => ({
            value: option,
            label: filterLabel(option),
          }))}
          onChange={setFilter}
        />

        <div className="min-w-48 flex-1 sm:max-w-xs">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder={t("tools.roster.view.searchByName")}
          />
        </div>
      </div>

      <p className="text-muted-foreground text-sm">
        {t("tools.roster.scan.results.legend")}
      </p>

      {listed.length === 0 ? (
        <MessageBox>{t("common.noResults")}</MessageBox>
      ) : (
        <VirtualGrid
          items={listed}
          getKey={({ reading }) => reading.id}
          minItemWidth={MIN_CARD_WIDTH}
          renderItem={(scanned) => (
            <ScannedStudentCard scanned={scanned} {...cardProps} />
          )}
        />
      )}
    </section>
  );
}

function SavePanel({
  roster,
  toSave,
  toCheck,
  canSave,
  saving,
  onSave,
}: SavePanelProps) {
  const t = useTranslations();

  return (
    <section className="flex flex-col gap-3 border-t pt-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-semibold">
          {roster.name || t("tools.roster.unnamed")}
        </h2>

        <p className="text-muted-foreground text-sm">
          {GAME_SERVER_NAMES[roster.gameServer]} / {roster.friendCode}
        </p>
      </div>

      <p className="text-sm">
        {t("tools.roster.scan.save.summary", {
          added: countStatus(toSave, "new"),
          changed: countStatus(toSave, "changed"),
        })}
      </p>

      {toCheck > 0 && (
        <p className="text-sm text-amber-700 dark:text-amber-400">
          {t("tools.roster.scan.save.toCheck", {
            count: toCheck,
          })}
        </p>
      )}

      <Button disabled={!canSave || saving} onClick={onSave}>
        {saving ? <LoaderCircleIcon className="animate-spin" /> : <SaveIcon />}
        {saving ? t("common.saving") : t("tools.roster.scan.save.button")}
      </Button>
    </section>
  );
}

export function RosterScanner({ rosterId }: { rosterId: Id<"roster"> }) {
  const t = useTranslations();

  const query = useQueryWithStatus(api.roster.getOwnById, {
    id: rosterId,
  });

  if (query.status === "pending") {
    return <MessageBox>{t("common.loading")}</MessageBox>;
  }

  if (query.status === "error" || !query.data) {
    return (
      <MessageBox className="border-destructive bg-destructive/10 text-xl text-foreground">
        {t("tools.roster.editor.failedToLoad")}
      </MessageBox>
    );
  }

  return <RosterScan roster={query.data} />;
}

function RosterScan({ roster }: { roster: Doc<"roster"> }) {
  const t = useTranslations();

  const router = useRouter();

  const { students, studentMap } = useStudents();

  const updateRoster = useMutation(api.roster.update);

  const scan = useRosterScan();

  const [viewed, setViewed] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { readings, uploads, reading, readingVideo, progress } = scan;

  const rosterStudents = useMemo(
    () =>
      students.filter(({ devName }) => devName !== ROSTER_EXCLUDED_DEV_NAME),
    [
      students,
    ],
  );

  const rosterItems = useMemo(
    () => savedRosterItems(roster.students, students),
    [
      roster.students,
      students,
    ],
  );

  const scannedStudents = useMemo(
    () => toScannedStudents(readings, rosterItems, studentMap),
    [
      readings,
      rosterItems,
      studentMap,
    ],
  );

  const toCheck = scannedStudents.filter(({ needsCheck }) => needsCheck);
  const ready = scannedStudents.filter(({ needsCheck }) => !needsCheck);

  // Later frames can still clear up a doubt, so there's one list until a video ends
  const listed = readingVideo ? scannedStudents.toReversed() : ready;

  const toSave = ready
    .filter(hasStudent)
    .filter(({ status }) => status !== "unchanged");

  const canSave = !reading && toSave.length > 0;

  const navigationGuard = useNavigationGuard({
    enabled: (reading || toSave.length > 0 || toCheck.length > 0) && !saving,
  });

  const readSoFar = progress.reduce((total, share) => total + share, 0);

  const doubtful = new Set(
    toCheck.map(({ reading: { id, video } }) => video?.upload ?? id),
  );

  const numberOf = new Map(
    uploads.map(({ id }, index) => [
      id,
      index + 1,
    ]),
  );

  function numbersOf(selected: RosterReading[]) {
    return [
      ...new Set(
        selected.map(({ id, video }) => numberOf.get(video?.upload ?? id)),
      ),
    ];
  }

  const unreadable = numbersOf(readings.filter(isUnreadable));

  const otherServer = numbersOf(
    readings.filter(
      ({ scan: page }) => page && !isFromServer(page, roster.gameServer),
    ),
  );

  function viewUpload(id: string) {
    const shown = readings.find(
      ({ id: readingId, video }) => readingId === id || video?.upload === id,
    );

    setViewed(shown?.id ?? null);
  }

  async function handleSave() {
    if (saving || !canSave) {
      return;
    }

    setSaving(true);

    const {
      name,
      introduction,
      visibility,
      accountLevel,
      studentRepId,
      gameServer,
      friendCode,
    } = roster;

    try {
      await updateRoster({
        id: roster._id,
        name,
        introduction,
        visibility,
        accountLevel,
        studentRepId,
        gameServer,
        friendCode,
        students: updateSavedStudents(
          roster.students,
          toSave.map(({ item }) => item),
        ),
      });

      await revalidateRosterPublicCache(gameServer, friendCode);

      scan.settle(toSave.map(({ reading }) => reading.id));

      track("roster_imported", {
        format: "scan",
        student_count: toSave.length,
      });

      toast.success(
        t("tools.roster.scan.save.saved", {
          count: toSave.length,
        }),
        {
          action: {
            label: t("tools.roster.scan.save.open"),
            onClick: () => router.push(`/rosters/edit/${roster._id}`),
          },
        },
      );

      if (navigationGuard.active) {
        navigationGuard.accept();
      }
    } catch (error) {
      console.error("Failed to save the scanned students", error);
      toast.error(t("tools.roster.editor.toasts.fail"));
    } finally {
      setSaving(false);
    }
  }

  const input = (
    <ScanInput
      uploads={uploads.map((upload) => ({
        ...upload,
        needsCheck: doubtful.has(upload.id),
      }))}
      shareText={t("tools.roster.scan.share.description")}
      liveText={t("tools.roster.scan.share.live")}
      onAdd={scan.add}
      onShare={scan.shareScreen}
      onStopSharing={scan.stopSharing}
      onView={viewUpload}
      onRemove={scan.remove}
      onClear={scan.clear}
    />
  );

  if (uploads.length === 0) {
    return (
      <div className="grid gap-x-8 gap-y-8 lg:grid-cols-2">
        {input}
        <RosterScanGuide />
      </div>
    );
  }

  const cardProps: CardProps = {
    gameServer: roster.gameServer,
    students: rosterStudents,
    label: scan.label,
    onSelectStudent: scan.selectStudent,
    onEdit: scan.edit,
    onConfirm: scan.confirm,
    onView: setViewed,
    onRemove: scan.remove,
  };

  return (
    <div className="grid items-start gap-x-8 gap-y-6 xl:grid-cols-[21rem_minmax(0,1fr)]">
      <aside className="flex min-w-0 flex-col gap-4 xl:sticky xl:top-4 xl:max-h-[calc(100svh-2rem)] xl:overflow-y-auto">
        {input}

        {readSoFar < progress.length && (
          <div className="flex flex-col gap-2">
            <Progress value={(readSoFar / progress.length) * 100} />

            <p className="text-muted-foreground text-sm tabular-nums">
              {t("tools.inventoryScanner.input.progress", {
                done: Math.floor(readSoFar),
                total: progress.length,
              })}
            </p>
          </div>
        )}

        <SavePanel
          roster={roster}
          toSave={toSave}
          toCheck={toCheck.length}
          canSave={canSave}
          saving={saving}
          onSave={handleSave}
        />

        <details className="border-t pt-4">
          <summary className="cursor-pointer font-semibold">
            {t("tools.roster.scan.instructions.title")}
          </summary>

          <div className="pt-3">
            <RosterScanInstructions />
          </div>
        </details>
      </aside>

      <div className="flex min-w-0 flex-col gap-6">
        {scan.loadFailed && (
          <Alert variant="destructive">
            <TriangleAlertIcon />

            <AlertTitle>
              {t("tools.roster.scan.warnings.load.title")}
            </AlertTitle>

            <AlertDescription>
              {t("tools.roster.scan.warnings.load.description")}
            </AlertDescription>
          </Alert>
        )}

        {!reading && !scan.loadFailed && unreadable.length > 0 && (
          <Alert variant="destructive">
            <TriangleAlertIcon />

            <AlertTitle>
              {t("tools.roster.scan.warnings.unreadable.title", {
                count: unreadable.length,
                screenshots: unreadable.join(", "),
              })}
            </AlertTitle>

            <AlertDescription>
              {t("tools.roster.scan.warnings.unreadable.description")}
            </AlertDescription>
          </Alert>
        )}

        <VideoWarnings
          failed={scan.loadFailed ? [] : scan.failedVideos}
          emptyText={t("tools.roster.scan.warnings.noStudent")}
        />

        {otherServer.length > 0 && (
          <Alert>
            <TriangleAlertIcon />

            <AlertTitle>
              {t("tools.roster.scan.warnings.server.title")}
            </AlertTitle>

            <AlertDescription>
              {t("tools.roster.scan.warnings.server.description", {
                count: otherServer.length,
                numbers: otherServer.join(", "),
                server: GAME_SERVER_NAMES[roster.gameServer],
              })}
            </AlertDescription>
          </Alert>
        )}

        {!readingVideo && toCheck.length > 0 && (
          <CheckList scannedStudents={toCheck} {...cardProps} />
        )}

        {listed.length > 0 && (
          <StudentList scannedStudents={listed} {...cardProps} />
        )}
      </div>

      <ScreenshotViewer
        screenshots={readings}
        viewed={
          viewed
            ? {
                id: viewed,
              }
            : null
        }
        onView={(next) => setViewed(next?.id ?? null)}
      />

      <SaveDialog
        open={navigationGuard.active && (canSave || saving)}
        closeOnSave={false}
        title={t("tools.roster.scan.saveDialog.title")}
        description={t(
          toCheck.length > 0
            ? "tools.roster.scan.saveDialog.toCheck"
            : "tools.roster.scan.saveDialog.description",
        )}
        onYes={handleSave}
        onNo={navigationGuard.accept}
        onCancel={navigationGuard.reject}
      />

      <ConfirmDialog
        open={navigationGuard.active && !canSave && !saving}
        onOpenChange={(open) => {
          if (!open) {
            navigationGuard.reject();
          }
        }}
        title={t("tools.roster.scan.leaveDialog.title")}
        description={t(
          reading
            ? "tools.roster.scan.leaveDialog.reading"
            : "tools.roster.scan.leaveDialog.toCheck",
        )}
        confirmText={t("tools.roster.scan.leaveDialog.leave")}
        cancelText={t("tools.roster.scan.leaveDialog.stay")}
        confirmVariant="destructive"
        onConfirm={navigationGuard.accept}
        onCancel={navigationGuard.reject}
      />
    </div>
  );
}
