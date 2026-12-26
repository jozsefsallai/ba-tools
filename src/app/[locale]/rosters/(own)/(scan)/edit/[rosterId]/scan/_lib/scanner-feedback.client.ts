import type { Report } from "@kikoe/react";
import { useSyncExternalStore } from "react";
import {
  createScanFiles,
  type SelectedScan,
} from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scan-files";
import type { RosterReading } from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scanned-students";
import {
  applyFeedbackOptions,
  kikoe,
  subscribeToFeedbackOptions,
} from "@/lib/feedback/kikoe.client";

// The names of the form, its topics and its fields are also in the project's settings
// on Kikoe
const FORM = "roster-scanner";

export const SCANNER_FEEDBACK_TOPICS = [
  "misread",
  "missed",
  "other",
] as const;

export const SCAN_TYPES = [
  "screenshots",
  "video",
  "screen_share",
] as const;

const FIELDS = {
  scanType: {
    type: "string",
  },
  link: {
    type: "string",
  },
} as const;

const NO_SCANS: readonly SelectedScan[] = [];

export type ScannerFeedbackTopic = (typeof SCANNER_FEEDBACK_TOPICS)[number];
export type ScanType = (typeof SCAN_TYPES)[number];

type ScannerReport = Report<ScannerFeedbackTopic, typeof FIELDS>;

export type ScannerDraft = NonNullable<typeof scannerDraft>;

type ScannerDraftState = ReturnType<ScannerDraft["getState"]>;

const listeners = new Set<() => void>();

// They aren't the draft's attachments, because those can't go over Kikoe's limits
let selectedScans = NO_SCANS;

// Out here, unsent feedback survives leaving the page
export const scannerDraft =
  kikoe
    ?.form(FORM, {
      topics: SCANNER_FEEDBACK_TOPICS,
      fields: FIELDS,
      beforeSend: async (report) =>
        applyFeedbackOptions(await addScans(report)),
    })
    .createDraft({
      topic: "misread",
    }) ?? null;

// Otherwise a failed report would be sent again with the old options
subscribeToFeedbackOptions(() => scannerDraft?.set({}));

async function addScans(report: ScannerReport): Promise<ScannerReport> {
  const { fields, attachments } = report;

  return {
    ...report,
    fields: {
      ...fields,
      link: hasLink(fields.scanType) ? fields.link : undefined,
    },
    attachments: [
      ...attachments,
      ...(await createScanFiles(selectedScans, attachments)),
    ],
  };
}

function updateSelectedScans(next: readonly SelectedScan[]) {
  selectedScans = next;

  // Otherwise a failed report would be sent again with the old scans
  scannerDraft?.set({});

  for (const listener of listeners) {
    listener();
  }
}

function subscribeToSelectedScans(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function useSelectedScans() {
  return useSyncExternalStore(
    subscribeToSelectedScans,
    () => selectedScans,
    () => NO_SCANS,
  );
}

async function loadImage(url: string) {
  try {
    return await (await fetch(url)).blob();
  } catch {
    return null;
  }
}

/** There's nothing to link to after sharing a screen. */
export function hasLink(
  scanType: string | undefined,
): scanType is Exclude<ScanType, "screen_share"> {
  return scanType === "screenshots" || scanType === "video";
}

export function toScanType(
  source: NonNullable<RosterReading["video"]>["source"] | undefined,
): ScanType {
  if (!source) {
    return "screenshots";
  }

  return source === "screen" ? "screen_share" : "video";
}

export function hasUnsentFeedback(
  { values, attachments }: ScannerDraftState,
  scans: readonly SelectedScan[],
) {
  return Boolean(
    values.message.trim() ||
      values.fields.link?.trim() ||
      values.rating ||
      attachments.length > 0 ||
      scans.length > 0,
  );
}

export function isSelected(
  scans: readonly SelectedScan[],
  { id }: RosterReading,
) {
  return scans.some(({ reading }) => reading.id === id);
}

export function selectScan(reading: RosterReading, label: string) {
  updateSelectedScans([
    ...selectedScans,
    {
      reading,
      label,
      // Right away, because the page may remove the image before the report is sent
      image: loadImage(reading.url),
    },
  ]);

  scannerDraft?.set({
    fields: {
      scanType: toScanType(reading.video?.source),
    },
  });
}

export function deselectScan(id: string) {
  updateSelectedScans(selectedScans.filter(({ reading }) => reading.id !== id));
}

export function clearSelectedScans() {
  updateSelectedScans(NO_SCANS);
}

/** Corrections are often made after the scan was selected. Saving clears them. */
export function updateSelectedReadings(readings: RosterReading[]) {
  const next = selectedScans.map((selected) => {
    const latest = readings.find(({ id }) => id === selected.reading.id);

    return latest &&
      latest !== selected.reading &&
      latest.scan === selected.reading.scan
      ? {
          ...selected,
          reading: latest,
        }
      : selected;
  });

  if (next.some((selected, index) => selected !== selectedScans[index])) {
    updateSelectedScans(next);
  }
}
