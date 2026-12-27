import type { StudentEngraveView } from "@/lib/data/engrave.server";
import { buildGameItemIconUrl } from "@/lib/url";
import type { EngraveStage } from "~prisma";

export const ENGRAVE_STAGE_STYLES: Record<
  EngraveStage,
  {
    plate: string;
    activePlate: string;
    tint: string;
    text: string;
  }
> = {
  Talent: {
    plate: "bg-blue-600",
    activePlate: "data-[state=active]:bg-blue-600",
    tint: "bg-blue-600/10 dark:bg-blue-400/15",
    text: "text-blue-700 dark:text-blue-300",
  },
  InnerPsyche: {
    plate: "bg-red-600",
    activePlate: "data-[state=active]:bg-red-600",
    tint: "bg-red-600/10 dark:bg-red-400/15",
    text: "text-red-700 dark:text-red-300",
  },
  Inherent: {
    plate: "bg-emerald-700",
    activePlate: "data-[state=active]:bg-emerald-700",
    tint: "bg-emerald-700/10 dark:bg-emerald-400/15",
    text: "text-emerald-700 dark:text-emerald-300",
  },
};

export const CREDITS_ICON_URL = buildGameItemIconUrl("Currency_Icon_Gold");

export type EngraveStepItem = Pick<
  StudentEngraveView["steps"][number],
  "step" | "stage" | "grade" | "iconUrl" | "bonuses" | "credits" | "materials"
> & {
  name: string;
};

export type EngraveStageItem = {
  stage: EngraveStage;
  name: string;
  backgroundUrl: string;
};

export type EngraveItem = Pick<
  StudentEngraveView["items"][number],
  "itemId" | "iconUrl"
> & {
  name: string;
};

export type EngraveRange = {
  from: number;
  to: number;
};
