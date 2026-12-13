"use client";

import { useLocale } from "next-intl";
import { useMemo } from "react";
import {
  GiftAffinityIcon,
  GiftInfo,
  GiftItemCard,
  getGiftName,
} from "@/app/[locale]/bond/_components/gift-info";
import {
  buildGiftTargetGridItems,
  GiftTargetAllocationGrid,
} from "@/app/[locale]/bond/_components/gift-target-allocation-grid";
import { GiftTotalInput } from "@/app/[locale]/bond/_components/gift-total-input";
import type {
  GiftWithStudents,
  StudentWithGifts,
} from "@/app/[locale]/bond/_lib/types";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  type GiftTargetDoc,
  getRemainingAllocatable,
  sortTargetsByGiftAffinity,
  type TargetAllocations,
} from "@/lib/bond/gift-utils";
import type { Id } from "~convex/dataModel";

export type GiftAllocationCardProps = {
  gift: GiftWithStudents;
  inventoryTotal: number;
  targets: GiftTargetDoc[];
  studentMap: Map<string, StudentWithGifts>;
  targetAllocations: TargetAllocations;
  onInventoryTotalChange: (value: number) => void;
  onAllocationChange: (
    targetId: Id<"giftTarget">,
    giftId: number,
    value: number,
  ) => void;
  onTargetSelect?: (targetId: Id<"giftTarget">) => void;
  selectedStudent?: StudentWithGifts | null;
  targetProjectedRanks: Record<Id<"giftTarget">, number>;
};

export function GiftAllocationCard({
  gift,
  inventoryTotal,
  targets,
  studentMap,
  targetAllocations,
  onInventoryTotalChange,
  onAllocationChange,
  onTargetSelect,
  selectedStudent,
  targetProjectedRanks,
}: GiftAllocationCardProps) {
  const locale = useLocale();

  const giftName = getGiftName(gift, locale);

  const sortedTargets = useMemo(
    () => sortTargetsByGiftAffinity(gift, targets, studentMap),
    [
      gift,
      targets,
      studentMap,
    ],
  );

  const gridItems = useMemo(
    () =>
      buildGiftTargetGridItems({
        targets: sortedTargets,
        studentMap,
        getAllocation: (targetId) =>
          targetAllocations[targetId]?.[gift.id] ?? 0,
        getMax: (targetId) =>
          getRemainingAllocatable(
            inventoryTotal,
            targetAllocations,
            gift.id,
            targetId,
          ),
        getProjectedRank: (targetId) => targetProjectedRanks[targetId] ?? 1,
        getAffinityIcon: (student) => (
          <GiftAffinityIcon gift={gift} student={student} />
        ),
        onAllocationChange: (targetId, value) =>
          onAllocationChange(targetId, gift.id, value),
      }),
    [
      sortedTargets,
      studentMap,
      targetAllocations,
      gift,
      inventoryTotal,
      onAllocationChange,
      targetProjectedRanks,
    ],
  );

  return (
    <div className="rounded-lg border bg-card p-4 flex flex-col gap-4 max-md:p-3 max-md:gap-3">
      <div className="flex gap-4 items-center max-md:gap-3">
        <Popover>
          <PopoverTrigger className="shrink-0 relative max-md:[zoom:0.7]">
            {selectedStudent && targets.length === 0 && (
              <div className="absolute -top-3 -right-3 z-10 pointer-events-none">
                <GiftAffinityIcon
                  gift={gift}
                  student={selectedStudent}
                  className="size-8 shrink-0"
                />
              </div>
            )}

            <GiftItemCard gift={gift} />
          </PopoverTrigger>

          <PopoverContent className="w-[90vw] md:w-[450px] ring-4 max-h-[500px] overflow-y-auto shadow-lg ring-black/75 dark:ring-white/75 p-0">
            <GiftInfo gift={gift} />
          </PopoverContent>
        </Popover>

        <div className="flex-1 min-w-0 font-bold text-lg truncate max-md:text-base">
          {giftName}
        </div>

        <GiftTotalInput
          value={inventoryTotal}
          onChange={onInventoryTotalChange}
        />
      </div>

      <GiftTargetAllocationGrid
        items={gridItems}
        onTargetSelect={onTargetSelect}
      />
    </div>
  );
}
