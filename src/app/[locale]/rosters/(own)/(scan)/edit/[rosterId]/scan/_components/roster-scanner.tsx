"use client";

import { useMutation } from "convex/react";
import { LoaderCircleIcon, SaveIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  savedRosterItems,
  updateSavedStudents,
} from "@/app/[locale]/rosters/_lib/roster-items";
import { RosterBottomBar } from "@/app/[locale]/rosters/(own)/_components/roster-bottom-bar";
import { RosterScanGuide } from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_components/roster-scan-guide";
import { ScanResults } from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_components/scan-results";
import { ScanViewer } from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_components/scan-viewer";
import { ScanWarnings } from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_components/scan-warnings";
import { ScannerFeedback } from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_components/scanner-feedback";
import {
  isKnown,
  type KnownStudent,
  notInScan,
} from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scan-groups";
import {
  isFromServer,
  type RosterReading,
  type ScanStatus,
  toScannedStudents,
} from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scanned-students";
import {
  isUnreadable,
  useRosterScan,
} from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/use-roster-scan";
import { MessageBox } from "@/components/common/message-box";
import { ScanInput } from "@/components/common/scan-input";
import { ScanToolbar } from "@/components/common/scan-toolbar";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { SaveDialog } from "@/components/dialogs/save-dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useNavigationGuard } from "@/hooks/use-navigation-guard";
import { useStudents } from "@/hooks/use-students";
import { Link, useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics/posthog.client";
import { revalidateRosterPublicCache } from "@/lib/cache";
import { useQueryWithStatus } from "@/lib/convex";
import { ROSTER_EXCLUDED_DEV_NAME } from "@/lib/student-utils";
import { GAME_SERVER_NAMES } from "@/lib/types";
import { api } from "~convex/api";
import type { Doc, Id } from "~convex/dataModel";

type ScannerHeadingProps = {
  feedback: ReactNode;
  children: ReactNode;
};

type SaveBarProps = {
  rosterId: Id<"roster">;
  toSave: KnownStudent[];
  toCheck: number;
  reading: boolean;
  saving: boolean;
  onSave: () => void;
};

type SaveSummaryProps = Pick<SaveBarProps, "toSave" | "toCheck" | "reading">;

function countStatus(scannedStudents: KnownStudent[], status: ScanStatus) {
  return scannedStudents.filter((scanned) => scanned.status === status).length;
}

function ScannerHeading({ feedback, children }: ScannerHeadingProps) {
  const t = useTranslations();

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h1 className="text-xl font-bold">{t("tools.roster.scan.title")}</h1>
        {feedback}
      </div>

      <p className="text-muted-foreground max-w-prose text-sm">{children}</p>
    </div>
  );
}

function ReadingProgress({ progress }: { progress: number[] }) {
  const t = useTranslations();

  const readSoFar = progress.reduce((total, share) => total + share, 0);

  if (readSoFar >= progress.length) {
    return null;
  }

  return (
    <div className="flex items-center gap-4">
      <Progress value={(readSoFar / progress.length) * 100} />

      <p className="text-muted-foreground shrink-0 text-sm tabular-nums">
        {t("tools.inventoryScanner.input.progress", {
          done: Math.floor(readSoFar),
          total: progress.length,
        })}
      </p>
    </div>
  );
}

function SaveSummary({ toSave, toCheck, reading }: SaveSummaryProps) {
  const t = useTranslations();

  if (reading) {
    return t("tools.roster.scan.save.reading");
  }

  if (toSave.length === 0) {
    return t("tools.roster.scan.save.checkFirst", {
      count: toCheck,
    });
  }

  return (
    <>
      {t("tools.roster.scan.save.summary", {
        added: countStatus(toSave, "new"),
        changed: countStatus(toSave, "changed"),
      })}

      {toCheck > 0 && (
        <span className="text-amber-700 dark:text-amber-400">
          {" "}
          {t("tools.roster.scan.save.toCheck", {
            count: toCheck,
          })}
        </span>
      )}
    </>
  );
}

function SaveBar({
  rosterId,
  toSave,
  toCheck,
  reading,
  saving,
  onSave,
}: SaveBarProps) {
  const t = useTranslations();

  if (!reading && !saving && toSave.length === 0 && toCheck === 0) {
    return (
      <RosterBottomBar
        actions={
          <Button asChild>
            <Link href={`/rosters/edit/${rosterId}`}>
              {t("tools.roster.scan.save.open")}
            </Link>
          </Button>
        }
      >
        {t("tools.roster.scan.save.upToDate")}
      </RosterBottomBar>
    );
  }

  return (
    <RosterBottomBar
      actions={
        <Button
          disabled={reading || saving || toSave.length === 0}
          onClick={onSave}
        >
          {saving ? (
            <LoaderCircleIcon className="animate-spin" />
          ) : (
            <SaveIcon />
          )}

          {saving ? t("common.saving") : t("tools.roster.scan.save.button")}
        </Button>
      }
    >
      <SaveSummary toSave={toSave} toCheck={toCheck} reading={reading} />
    </RosterBottomBar>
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

  const missing = reading ? [] : notInScan(rosterItems, scannedStudents);

  const toSave = ready
    .filter(isKnown)
    .filter(({ status }) => status !== "unchanged");

  const canSave = !reading && toSave.length > 0;

  const navigationGuard = useNavigationGuard({
    enabled: (reading || toSave.length > 0 || toCheck.length > 0) && !saving,
  });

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

  const inputProps = {
    uploads: uploads.map((upload) => ({
      ...upload,
      needsCheck: doubtful.has(upload.id),
    })),
    liveText: t("tools.roster.scan.share.live"),
    onAdd: scan.add,
    onShare: scan.shareScreen,
    onStopSharing: scan.stopSharing,
    onView: viewUpload,
    onRemove: scan.remove,
    onClear: scan.clear,
  };

  const feedback = (
    <ScannerFeedback readings={readings} uploads={uploads} label={scan.label} />
  );

  if (uploads.length === 0) {
    return (
      <div className="flex flex-col gap-8">
        <ScannerHeading feedback={feedback}>
          {t("tools.roster.scan.description")}
        </ScannerHeading>

        <div className="grid gap-x-8 gap-y-8 lg:grid-cols-2">
          <ScanInput
            {...inputProps}
            shareText={t("tools.roster.scan.share.description")}
          />

          <RosterScanGuide />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <ScannerHeading feedback={feedback}>
        {roster.name || t("tools.roster.unnamed")} /{" "}
        {GAME_SERVER_NAMES[roster.gameServer]} / {roster.friendCode}
      </ScannerHeading>

      <ScanToolbar {...inputProps} />
      <ReadingProgress progress={progress} />

      <ScanWarnings
        loadFailed={scan.loadFailed}
        unreadableNumbers={reading ? [] : unreadable}
        otherServerNumbers={otherServer}
        failedVideos={scan.failedVideos}
        gameServer={roster.gameServer}
      />

      {scannedStudents.length > 0 && (
        <>
          <ScanResults
            scannedStudents={scannedStudents}
            missing={missing}
            readingVideo={readingVideo}
            gameServer={roster.gameServer}
            students={rosterStudents}
            viewed={viewed}
            label={scan.label}
            onSelectStudent={scan.selectStudent}
            onEdit={scan.edit}
            onConfirm={scan.confirm}
            onView={setViewed}
            onRemove={scan.remove}
          />

          <SaveBar
            rosterId={roster._id}
            toSave={toSave}
            toCheck={toCheck.length}
            reading={reading}
            saving={saving}
            onSave={handleSave}
          />
        </>
      )}

      <ScanViewer
        readings={readings}
        scannedStudents={scannedStudents}
        readingVideo={readingVideo}
        gameServer={roster.gameServer}
        students={rosterStudents}
        viewed={viewed}
        label={scan.label}
        onSelectStudent={scan.selectStudent}
        onEdit={scan.edit}
        onConfirm={scan.confirm}
        onView={setViewed}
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
