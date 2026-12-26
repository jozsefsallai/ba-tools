"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
import type { RosterItem } from "@/app/[locale]/rosters/(own)/_lib/roster-items";
import {
  ConfirmButton,
  ScannedStudentPanel,
} from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_components/scanned-student-panel";
import {
  nextToCheck,
  toScanGroups,
} from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scan-groups";
import type {
  RosterReading,
  ScannedStudent,
} from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scanned-students";
import { ScreenshotViewer } from "@/components/common/screenshot-viewer";
import type { LayoutStudent } from "@/lib/data/layout-students";
import type { GameServer } from "@/lib/types";

type ScanViewerProps = {
  readings: RosterReading[];
  scannedStudents: ScannedStudent[];
  readingVideo: boolean;
  gameServer: GameServer;
  students: LayoutStudent[];
  viewed: string | null;
  label: (reading: RosterReading) => string;
  onSelectStudent: (id: string, studentId: string) => void;
  onEdit: (id: string, changes: Partial<RosterItem>) => void;
  onConfirm: (ids: string[]) => void;
  onView: (id: string | null) => void;
};

function UnusedReading({ reading }: { reading: RosterReading }) {
  const t = useTranslations();

  function text() {
    if (reading.status === "reading") {
      return t("common.loading");
    }

    return reading.scan
      ? t("tools.roster.scan.results.replaced")
      : t("tools.inventoryScanner.input.failed");
  }

  return <p className="text-muted-foreground p-1.5 text-sm">{text()}</p>;
}

export function ScanViewer({
  readings,
  scannedStudents,
  readingVideo,
  gameServer,
  students,
  viewed,
  label,
  onSelectStudent,
  onEdit,
  onConfirm,
  onView,
}: ScanViewerProps) {
  const ordered = useMemo(() => {
    const listed = toScanGroups(scannedStudents, readingVideo, "").flatMap(
      (group) => group.students.map(({ reading }) => reading),
    );

    return [
      ...new Set([
        ...listed,
        ...readings,
      ]),
    ];
  }, [
    readings,
    scannedStudents,
    readingVideo,
  ]);

  const reading = readings.find(({ id }) => id === viewed);
  const scanned = scannedStudents.find((entry) => entry.reading === reading);

  function handleConfirm(id: string) {
    onConfirm([
      id,
    ]);

    onView(nextToCheck(scannedStudents, id));
  }

  function values() {
    if (!reading) {
      return null;
    }

    if (!scanned) {
      return <UnusedReading reading={reading} />;
    }

    return (
      <>
        <div
          key={reading.id}
          className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-1.5"
        >
          <ScannedStudentPanel
            scanned={scanned}
            gameServer={gameServer}
            students={students}
            modal
            label={label}
            onSelectStudent={(student) =>
              onSelectStudent(reading.id, student.id)
            }
            onEdit={(changes) => onEdit(reading.id, changes)}
          />
        </div>

        {scanned.needsCheck && (
          <div className="flex px-1.5 pb-1.5">
            <ConfirmButton
              scanned={scanned}
              hasMoreToCheck={nextToCheck(scannedStudents, reading.id) !== null}
              onConfirm={() => handleConfirm(reading.id)}
            />
          </div>
        )}
      </>
    );
  }

  return (
    <ScreenshotViewer
      screenshots={ordered}
      viewed={
        viewed
          ? {
              id: viewed,
            }
          : null
      }
      onView={(next) => onView(next?.id ?? null)}
      aside={values()}
    />
  );
}
