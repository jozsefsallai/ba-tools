import type {
  RecruitmentScreenshotScan,
  StudentTemplates,
} from "@/lib/recruitment-scan/types";

export type RecruitmentScanRequest =
  | {
      kind: "init";
      templates: StudentTemplates;
    }
  | {
      kind: "scan";
      id: number;
      file: Blob;
    };

export type RecruitmentScanResponse =
  | {
      id: number;
      /** Null when the image doesn't show recruited students */
      result: RecruitmentScreenshotScan | null;
      error?: never;
    }
  | {
      id: number;
      error: string;
      result?: never;
    };
