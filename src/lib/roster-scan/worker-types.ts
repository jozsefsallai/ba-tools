import type {
  GearIcon,
  RosterScreenshotScan,
  StudentEquipment,
  StudentNames,
} from "@/lib/roster-scan/types";
import type { ScanJobRequest, ScanJobResponse } from "@/lib/scan-worker-pool";

export type RosterScanRequest =
  | {
      kind: "init";
      names: StudentNames;
      equipment: StudentEquipment;
      /** Empty when they couldn't be loaded */
      gearIcons: GearIcon[];
      /** Where the fonts are, as a worker's own URL can be a blob */
      origin: string;
    }
  | ScanJobRequest;

export type RosterScanResult = {
  /** Null when it isn't of a student's page */
  scan: RosterScreenshotScan | null;
  /** Only when it was asked for */
  image?: Blob;
};

export type RosterScanResponse = ScanJobResponse<RosterScanResult>;
