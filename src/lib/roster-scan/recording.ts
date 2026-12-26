import type {
  RosterScreenshotScan,
  ScannedField,
  ScannedValues,
} from "@/lib/roster-scan/types";

const FIELDS: ScannedField[] = [
  "starLevel",
  "ueLevel",
  "level",
  "relationshipRank",
  "ex",
  "basic",
  "enhanced",
  "sub",
  "equipmentSlot1",
  "equipmentSlot2",
  "equipmentSlot3",
  "equipmentSlot4",
  "attackLevel",
  "hpLevel",
  "healLevel",
];

// Certain readings that outweigh a single one of another value
const MIN_CLEAR_MAJORITY = 3;

// When the page never settled, as a single frame can show two students at once
const MIN_MOVING_READINGS = 2;

type FrameReading = {
  time: number;
  scan: RosterScreenshotScan;
  /** False for a frame that may be of the page changing */
  settled: boolean;
  /** Null once another frame is shown for the student */
  image: Blob | null;
};

type ShownFrame = FrameReading & {
  image: Blob;
};

type Visit = {
  /** Null while it's in doubt */
  studentId: string | null;
  frames: FrameReading[];
};

type MergedValues = Pick<RosterScreenshotScan, "values" | "uncertain">;

type Vote = {
  value: ScannedValues[ScannedField];
  certain: number;
  total: number;
};

type StudentVisits = Map<string | null, Visit[]>;

export type RecordedStudent = {
  key: string;
  time: number;
  /** Stays the same when they're shown again */
  firstTime: number;
  scan: RosterScreenshotScan;
  image: Blob;
};

function isShown(frame: FrameReading): frame is ShownFrame {
  return frame.image !== null;
}

function certainStudent({ studentId, studentUncertain }: RosterScreenshotScan) {
  return studentUncertain ? null : studentId;
}

export function hasSameValues(a: ScannedValues, b: ScannedValues) {
  return FIELDS.every((field) => a[field] === b[field]);
}

function continuesVisit({ studentId, frames }: Visit, { scan }: FrameReading) {
  const last = frames[frames.length - 1].scan;
  const student = certainStudent(scan);

  if (studentId && student) {
    return studentId === student;
  }

  // Students next to each other can have the same values, so those only tell when
  // a name can't be read at all
  return scan.studentId !== null && last.studentId !== null
    ? scan.studentId === last.studentId
    : hasSameValues(scan.values, last.values);
}

function toVisits(frames: FrameReading[], gaps: number[]) {
  const visits: Visit[] = [];

  for (const frame of frames) {
    const visit = visits.at(-1);
    const since = visit?.frames.at(-1)?.time ?? 0;
    const isApart = gaps.some((gap) => gap > since && gap < frame.time);

    if (visit && !isApart && continuesVisit(visit, frame)) {
      visit.studentId ??= certainStudent(frame.scan);
      visit.frames.push(frame);
    } else {
      visits.push({
        studentId: certainStudent(frame.scan),
        frames: [
          frame,
        ],
      });
    }
  }

  return visits;
}

function reliableFrames(frames: FrameReading[]) {
  const settled = frames.filter((frame) => frame.settled);

  return settled.length > 0 ? settled : frames;
}

function votesFor(field: ScannedField, frames: FrameReading[]) {
  const votes: Vote[] = [];

  for (const { scan } of frames) {
    if (!(field in scan.values)) {
      continue;
    }

    const value = scan.values[field];
    let vote = votes.find((other) => other.value === value);

    if (!vote) {
      vote = {
        value,
        certain: 0,
        total: 0,
      };

      votes.push(vote);
    }

    vote.total++;
    vote.certain += scan.uncertain.includes(field) ? 0 : 1;
  }

  return votes.sort((a, b) => b.certain - a.certain || b.total - a.total);
}

function isClear(winner: Vote, others: Vote[]) {
  const contrary = others.reduce((total, { certain }) => total + certain, 0);

  return (
    contrary === 0 || (contrary === 1 && winner.certain >= MIN_CLEAR_MAJORITY)
  );
}

function lastCertainValue(visits: MergedValues[], field: ScannedField) {
  return visits.findLast(({ uncertain }) => !uncertain.includes(field))?.values[
    field
  ];
}

/** Values go by majority. Earlier visits can only confirm a doubtful one. */
function mergeValues(
  frames: FrameReading[],
  earlier: MergedValues[] = [],
): MergedValues {
  const values: ScannedValues = {};
  const uncertain: ScannedField[] = [];

  const minReadings = frames.some(({ settled }) => settled)
    ? 1
    : MIN_MOVING_READINGS;

  for (const field of FIELDS) {
    const [winner, ...others] = votesFor(field, reliableFrames(frames));

    if (winner) {
      Object.assign(values, {
        [field]: winner.value,
      });
    }

    const isCertain =
      winner &&
      (winner.certain >= minReadings
        ? isClear(winner, others)
        : lastCertainValue(earlier, field) === winner.value);

    if (!isCertain) {
      uncertain.push(field);
    }
  }

  return {
    values,
    uncertain,
  };
}

function releaseOthers(frames: FrameReading[], shown: FrameReading) {
  for (const frame of frames) {
    if (frame !== shown) {
      frame.image = null;
    }
  }
}

function bestFrame(frames: FrameReading[], values: ScannedValues) {
  function errors({ scan }: FrameReading) {
    return (
      scan.uncertain.length +
      FIELDS.filter((field) => scan.values[field] !== values[field]).length
    );
  }

  return frames
    .filter(isShown)
    .toSorted((a, b) => errors(a) - errors(b) || b.time - a.time)
    .at(0);
}

/** Merges frames, which can be added out of order, into a scan of each student. */
export class RosterRecording {
  private frames: FrameReading[] = [];

  private gaps: number[] = [];

  addGap(time: number) {
    this.gaps.push(time);
  }

  add(frame: ShownFrame) {
    this.frames.push(frame);
    this.frames.sort((a, b) => a.time - b.time);
  }

  /** Lets go of the images that aren't in the result. */
  students() {
    const byStudent: StudentVisits = new Map();
    const students: RecordedStudent[] = [];

    for (const visit of toVisits(this.frames, this.gaps)) {
      byStudent.set(visit.studentId, [
        ...(byStudent.get(visit.studentId) ?? []),
        visit,
      ]);
    }

    for (const [studentId, group] of byStudent) {
      if (studentId === null) {
        students.push(
          ...group.flatMap(
            (visit) => this.mergeUnknown(visit, byStudent) ?? [],
          ),
        );
      } else {
        students.push(...this.mergeKnown(studentId, group));
      }
    }

    return students.sort((a, b) => a.time - b.time);
  }

  /** The last visit counts, as the student may have changed in between. */
  private mergeKnown(studentId: string, visits: Visit[]): RecordedStudent[] {
    const last = visits[visits.length - 1].frames;
    const earlier = visits.slice(0, -1).map(({ frames }) => frames);

    const merged = mergeValues(
      last,
      earlier.map((frames) => mergeValues(frames)),
    );

    const shown =
      bestFrame(last, merged.values) ??
      bestFrame(earlier.flat(), merged.values);

    if (!shown) {
      return [];
    }

    releaseOthers(earlier.flat(), shown);
    releaseOthers(last, shown);

    return [
      {
        key: studentId,
        time: shown.time,
        firstTime: visits[0].frames[0].time,
        image: shown.image,
        scan: {
          ...shown.scan,
          ...merged,
          studentId,
          studentUncertain: false,
        },
      },
    ];
  }

  private mergeUnknown(
    { frames }: Visit,
    byStudent: StudentVisits,
  ): RecordedStudent | null {
    const merged = mergeValues(frames);
    const shown = bestFrame(frames, merged.values);

    if (!shown) {
      return null;
    }

    releaseOthers(frames, shown);

    // The video shows that student elsewhere, so this has to be another one
    const studentId = byStudent.has(shown.scan.studentId)
      ? null
      : shown.scan.studentId;

    const isPassing =
      frames.length < MIN_MOVING_READINGS &&
      frames.every(({ settled }) => !settled);

    // Halfway from one student to the next, unless it may be one shown just once
    if (isPassing && studentId === null) {
      return null;
    }

    return {
      key: `?${frames[0].time}`,
      time: shown.time,
      firstTime: frames[0].time,
      image: shown.image,
      scan: {
        ...shown.scan,
        ...merged,
        studentId,
        studentUncertain: true,
      },
    };
  }
}
