import type { RosterItem } from "@/app/[locale]/rosters/(own)/_lib/roster-items";
import type { ScannedStudent } from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scanned-students";
import { orderStudentsByFuzzyNameQuery } from "@/lib/student-search-query";

export type KnownStudent = ScannedStudent & {
  item: RosterItem;
};

export type ScanGroup = {
  key: "reading" | "check" | "changed" | "new" | "unchanged";
  students: ScannedStudent[];
};

export function isKnown(scanned: ScannedStudent): scanned is KnownStudent {
  return scanned.item !== null;
}

export function notInScan(
  rosterItems: RosterItem[],
  scannedStudents: ScannedStudent[],
) {
  const scanned = new Set(scannedStudents.map(({ item }) => item?.student.id));

  return rosterItems.filter(({ student }) => !scanned.has(student.id));
}

export function nextToCheck(scannedStudents: ScannedStudent[], id: string) {
  const ids = scannedStudents
    .filter(({ needsCheck }) => needsCheck)
    .map(({ reading }) => reading.id);

  const next = ids[ids.indexOf(id) + 1] ?? ids[0];

  return next === undefined || next === id ? null : next;
}

function searchScanned(scannedStudents: ScannedStudent[], query: string) {
  if (!query) {
    return scannedStudents;
  }

  const byStudent = new Map(
    scannedStudents.filter(isKnown).map((scanned) => [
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
}

export function toScanGroups(
  scannedStudents: ScannedStudent[],
  readingVideo: boolean,
  search: string,
): ScanGroup[] {
  const matches = searchScanned(scannedStudents, search.trim());

  // Later frames can still clear up a doubt, so there's one list until a video ends
  if (readingVideo) {
    return matches.length > 0
      ? [
          {
            key: "reading",
            students: matches.toReversed(),
          },
        ]
      : [];
  }

  const ready = matches.filter(({ needsCheck }) => !needsCheck);

  const groups: ScanGroup[] = [
    {
      key: "check",
      students: matches.filter(({ needsCheck }) => needsCheck),
    },
    ...(
      [
        "changed",
        "new",
        "unchanged",
      ] as const
    ).map((status) => ({
      key: status,
      students: ready.filter(({ scannedStatus }) => scannedStatus === status),
    })),
  ];

  return groups.filter(({ students }) => students.length > 0);
}
