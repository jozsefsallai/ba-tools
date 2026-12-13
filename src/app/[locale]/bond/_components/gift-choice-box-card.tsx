"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import {
  buildGiftTargetGridItems,
  GiftTargetAllocationGrid,
} from "@/app/[locale]/bond/_components/gift-target-allocation-grid";
import { GiftTotalInput } from "@/app/[locale]/bond/_components/gift-total-input";
import type { StudentWithGifts } from "@/app/[locale]/bond/_lib/types";
import giftLovedImage from "@/assets/images/gift_loved.png";
import { ItemCard } from "@/components/common/item-card";
import {
  type GiftTargetDoc,
  getRemainingBoxAllocatable,
  type TargetBoxAllocations,
} from "@/lib/bond/gift-utils";
import type { Id } from "~convex/dataModel";

export type GiftChoiceBoxCardProps = {
  inventoryTotal: number;
  targets: GiftTargetDoc[];
  studentMap: Map<string, StudentWithGifts>;
  boxAllocations: TargetBoxAllocations;
  onInventoryTotalChange: (value: number) => void;
  onAllocationChange: (targetId: Id<"giftTarget">, value: number) => void;
  onTargetSelect?: (targetId: Id<"giftTarget">) => void;
  targetProjectedRanks: Record<Id<"giftTarget">, number>;
};

export function GiftChoiceBoxCard({
  inventoryTotal,
  targets,
  studentMap,
  boxAllocations,
  onInventoryTotalChange,
  onAllocationChange,
  onTargetSelect,
  targetProjectedRanks,
}: GiftChoiceBoxCardProps) {
  const t = useTranslations();

  const sortedTargets = useMemo(() => {
    return [
      ...targets,
    ].sort((a, b) => {
      const nameA = studentMap.get(a.studentId)?.name ?? a.studentId;
      const nameB = studentMap.get(b.studentId)?.name ?? b.studentId;

      return nameA.localeCompare(nameB);
    });
  }, [
    targets,
    studentMap,
  ]);

  const gridItems = useMemo(
    () =>
      buildGiftTargetGridItems({
        targets: sortedTargets,
        studentMap,
        getAllocation: (targetId) => boxAllocations[targetId] ?? 0,
        getMax: (targetId) =>
          getRemainingBoxAllocatable(inventoryTotal, boxAllocations, targetId),
        getProjectedRank: (targetId) => targetProjectedRanks[targetId] ?? 1,
        getAffinityIcon: () => (
          <Image
            src={giftLovedImage}
            alt={t("tools.bond.item.loved")}
            className="size-6 shrink-0"
          />
        ),
        onAllocationChange,
      }),
    [
      sortedTargets,
      studentMap,
      boxAllocations,
      inventoryTotal,
      onAllocationChange,
      targetProjectedRanks,
      t,
    ],
  );

  return (
    <div className="rounded-lg border bg-card p-4 flex flex-col gap-4 max-md:p-3 max-md:gap-3">
      <div className="flex gap-4 items-center max-md:gap-3">
        <ItemCard
          name={t("tools.bond.choiceBox.name")}
          iconName="item_icon_favor_selection"
          description={t("tools.bond.choiceBox.description")}
          rarity="SR"
          displayName={false}
          className="shrink-0 max-md:[zoom:0.7]"
        />

        <div className="flex-1 min-w-0 font-bold text-lg truncate max-md:text-base">
          {t("tools.bond.choiceBox.name")}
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
