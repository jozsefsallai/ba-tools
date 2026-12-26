import {
  compareRosterItem,
  createRosterItem,
  type RosterItem,
} from "@/app/[locale]/rosters/_lib/roster-items";
import type { LayoutStudent } from "@/lib/data/layout-students";
import type { RosterScreenshotScan } from "@/lib/roster-scan/types";
import type { VideoState } from "@/lib/scan-video/video-state";
import type { GameServer } from "@/lib/types";

export type RosterReading = {
  id: string;
  name: string;
  url: string;
  status: "reading" | "done" | "failed";
  scan: RosterScreenshotScan | null;
  studentId: string | null;
  edits: Partial<RosterItem>;
  checked: boolean;
  /** Place of the upload in the list */
  order: number;
  video?: {
    upload: string;
    source: VideoState["source"]["kind"];
    time: number;
    firstTime: number;
  };
};

export type ScanStatus = "new" | "changed" | "unchanged";

export type ScannedStudent = {
  reading: RosterReading;
  scan: RosterScreenshotScan;
  item: RosterItem | null;
  current: RosterItem | null;
  status: ScanStatus;
  /** The status before corrections, so that a correction doesn't move the card */
  scannedStatus: ScanStatus;
  studentUncertain: boolean;
  needsCheck: boolean;
  replaces: RosterReading[];
};

function statusOf(item: RosterItem, current: RosterItem | null): ScanStatus {
  if (!current) {
    return "new";
  }

  return compareRosterItem(current, item) ? "unchanged" : "changed";
}

function groupByStudent(readings: RosterReading[]) {
  const byStudent = new Map<string, RosterReading[]>();

  for (const reading of readings) {
    const { scan, studentId } = reading;

    if (scan && studentId) {
      byStudent.set(studentId, [
        ...(byStudent.get(studentId) ?? []),
        reading,
      ]);
    }
  }

  return byStudent;
}

function compareFirstSeen(a: RosterReading, b: RosterReading) {
  return (
    a.order - b.order || (a.video?.firstTime ?? 0) - (b.video?.firstTime ?? 0)
  );
}

function firstSeen({ reading, replaces }: ScannedStudent) {
  return [
    ...replaces,
    reading,
  ].sort(compareFirstSeen)[0];
}

/** Has the last reading of each student, in the order they were seen first. */
export function toScannedStudents(
  readings: RosterReading[],
  rosterItems: RosterItem[],
  studentMap: Record<string, LayoutStudent>,
): ScannedStudent[] {
  const byStudent = groupByStudent(readings);

  const currentItems = new Map(
    rosterItems.map((item) => [
      item.student.id,
      item,
    ]),
  );

  const scannedStudents = readings.flatMap((reading): ScannedStudent[] => {
    const { scan, studentId, edits, checked } = reading;

    if (!scan) {
      return [];
    }

    const student = studentId ? studentMap[studentId] : undefined;

    if (!student) {
      return [
        {
          reading,
          scan,
          item: null,
          current: null,
          status: "new",
          scannedStatus: "new",
          studentUncertain: true,
          needsCheck: true,
          replaces: [],
        },
      ];
    }

    const sameStudent = byStudent.get(student.id) ?? [];

    if (sameStudent.at(-1) !== reading) {
      return [];
    }

    const current = currentItems.get(student.id) ?? null;

    // Values that couldn't be read stay as they are in the roster
    const scanned = {
      ...(current ?? createRosterItem(student)),
      ...scan.values,
    };

    const item = {
      ...scanned,
      ...edits,
    };

    const studentUncertain =
      scan.studentUncertain && studentId === scan.studentId;

    return [
      {
        reading,
        scan,
        item,
        current,
        status: statusOf(item, current),
        scannedStatus: statusOf(scanned, current),
        studentUncertain,
        needsCheck: !checked && (studentUncertain || scan.uncertain.length > 0),
        replaces: sameStudent.slice(0, -1),
      },
    ];
  });

  return scannedStudents.sort((a, b) =>
    compareFirstSeen(firstSeen(a), firstSeen(b)),
  );
}

/** Only the Japanese server's game is in Japanese. */
export function isFromServer(
  { language }: RosterScreenshotScan,
  gameServer: GameServer,
) {
  if (gameServer === "CN") {
    return false;
  }

  return (language === "jp") === (gameServer === "JP");
}
