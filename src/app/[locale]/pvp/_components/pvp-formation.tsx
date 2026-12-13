"use client";

import { ShieldIcon, SwordIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useMemo } from "react";
import { PVPFormationDamageChart } from "@/app/[locale]/pvp/_components/pvp-formation-damage-chart";
import { STRIKER_SLOTS } from "@/app/[locale]/pvp/_lib/team";
import type {
  PVPMatchResult,
  PVPMatchType,
} from "@/app/[locale]/pvp/_lib/types";
import { EmptyCard } from "@/components/common/empty-card";
import { StudentCard } from "@/components/common/student-card";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useStudents } from "@/hooks/use-students";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { buildStudentPortraitUrl } from "@/lib/url";
import { cn } from "@/lib/utils";
import type { Doc } from "~convex/dataModel";

const RANK_THRESHOLDS = {
  PLATINUM: 100,
  GOLD: 5000,
  SILVER: 10000,
};

export type PVPFormationProps = {
  formation: Doc<"pvpMatchRecord">["ownTeam"];
  name: string;
  kind: PVPMatchType;
  result: PVPMatchResult;
  rank?: number;
  studentRep?: LayoutStudent | null;
  damageChartOpen: boolean;
  highestDamage: number;
  showHeader?: boolean;
  slotTooltips?: Array<ReactNode | undefined>;
};

type FormationSlotProps = {
  slot: PVPFormationProps["formation"][number] & {
    student: LayoutStudent | null;
  };
  tooltip?: ReactNode;
};

function rankColor(rank?: number) {
  if (!rank) {
    return "text-muted-foreground";
  }

  if (rank <= RANK_THRESHOLDS.PLATINUM) {
    return "text-purple-400";
  }

  if (rank <= RANK_THRESHOLDS.GOLD) {
    return "text-yellow-400";
  }

  if (rank <= RANK_THRESHOLDS.SILVER) {
    return "text-gray-400";
  }

  return "text-orange-700";
}

function PVPRank({ rank }: { rank?: number }) {
  const t = useTranslations();

  return (
    <span className={cn("font-bold", rankColor(rank))}>
      {rank ?? t("common.notAvailable")}
    </span>
  );
}

function FormationSlot({ slot, tooltip }: FormationSlotProps) {
  const content = (
    <div
      className={cn(
        "rounded-[11%] transition-opacity",
        tooltip !== undefined && "opacity-75 brightness-90 saturate-75",
      )}
    >
      {slot.student ? (
        <StudentCard
          student={slot.student}
          level={slot.level}
          starLevel={slot.starLevel}
          ueLevel={slot.ueLevel}
        />
      ) : (
        <EmptyCard />
      )}
    </div>
  );

  if (!tooltip) {
    return content;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>{content}</TooltipTrigger>

      <TooltipContent side="top" className="max-w-64 text-center">
        {tooltip}
      </TooltipContent>
    </Tooltip>
  );
}

export function PVPFormation({
  formation,
  name,
  kind,
  result,
  rank,
  studentRep,
  damageChartOpen,
  highestDamage,
  showHeader = true,
  slotTooltips,
}: PVPFormationProps) {
  const t = useTranslations();

  const { studentMap } = useStudents();

  const slots = useMemo(
    () =>
      formation.map((item) => ({
        ...item,
        student: item.studentId ? (studentMap[item.studentId] ?? null) : null,
      })),
    [
      formation,
      studentMap,
    ],
  );

  const strikers = slots.slice(0, STRIKER_SLOTS);
  const specials = slots.slice(STRIKER_SLOTS);

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex min-w-0 flex-col items-center gap-2 max-md:w-full">
        {showHeader && (
          <div className="flex max-w-full flex-wrap items-center justify-center gap-2 text-center">
            {kind === "attack" && <SwordIcon />}
            {kind === "defense" && <ShieldIcon />}

            <div
              className={cn(
                "font-nexon-football-gothic font-bold italic mt-1 mr-1",
                {
                  "text-green-500": result === "win",
                  "text-red-500": result === "loss",
                },
              )}
            >
              {result === "win"
                ? t("tools.pvp.match.win")
                : t("tools.pvp.match.loss")}
            </div>

            {studentRep && (
              <img
                src={buildStudentPortraitUrl(studentRep)}
                alt={studentRep.name}
                className="h-6"
              />
            )}

            <div className="font-bold">{name}</div>

            {rank !== undefined && (
              <div className="text-sm text-muted-foreground">
                {t.rich("tools.pvp.match.rankInline", {
                  rank: () => <PVPRank rank={rank} />,
                })}
              </div>
            )}
          </div>
        )}

        <div className="flex max-w-full flex-wrap items-center justify-center gap-3 [zoom:0.8] max-md:[zoom:0.68]">
          <div className="flex items-center justify-center gap-[2px]">
            {strikers.map((slot, index) => (
              <FormationSlot
                key={index}
                slot={slot}
                tooltip={slotTooltips?.[index]}
              />
            ))}
          </div>

          <div className="flex items-center justify-center gap-[2px]">
            {specials.map((slot, offset) => (
              <FormationSlot
                key={STRIKER_SLOTS + offset}
                slot={slot}
                tooltip={slotTooltips?.[STRIKER_SLOTS + offset]}
              />
            ))}
          </div>
        </div>

        {damageChartOpen && (
          <div className="max-w-full overflow-x-auto max-md:w-full">
            <PVPFormationDamageChart
              formation={formation}
              highestDamage={highestDamage}
            />
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}
