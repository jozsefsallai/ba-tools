import type { LayoutStudent } from "@/lib/data/layout-students";
import type { PvpUnitImport } from "@/lib/pvp";
import type {
  PVPCounterRange,
  PVPFormationPresetType,
  StarLevel,
  UELevel,
} from "@/lib/types";
import type { Doc } from "~convex/dataModel";

export type {
  PVPFormationPresetType,
  PVPMatchType,
} from "@/lib/types";

export type PVPFormationStudentItem = {
  report?: PvpUnitImport;
  student?: LayoutStudent;
  level?: number;
  starLevel?: StarLevel;
  ueLevel?: UELevel;
  damage?: number;
  counter?:
    | {
        kind: "range";
        value: PVPCounterRange;
      }
    | {
        kind: "tank";
      }
    | {
        kind: "any";
      };
};

export type PVPFormationStudentRecord = Omit<
  Doc<"pvpMatchRecord">["ownTeam"][number],
  "damage"
>;

export type PVPEnemyTeam = {
  teamKey: string;
  team: PVPFormationStudentRecord[];
  roles: PVPFormationPresetType;
  encounterCounts: {
    attack: number;
    defense: number;
    total: number;
  };
  updatedAt?: number;
  manualTeamId?: string;
};

export type PVPMatchResult = "win" | "loss";
