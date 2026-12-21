import type {
  CafeVisitScreenshotScan,
  PortraitTemplates,
} from "@/lib/cafe-visit-scan/types";

export type CafeVisitScanRequest =
  | {
      kind: "init";
      templates: PortraitTemplates;
    }
  | {
      kind: "scan";
      id: number;
      file: Blob;
    };

export type CafeVisitScanResponse =
  | {
      id: number;
      result: CafeVisitScreenshotScan | null;
      error?: never;
    }
  | {
      id: number;
      error: string;
      result?: never;
    };
