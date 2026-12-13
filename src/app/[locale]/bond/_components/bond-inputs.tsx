"use client";

import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { AddBondExpDialog } from "@/app/[locale]/bond/_components/add-bond-exp-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MAX_BOND_RANK } from "@/lib/bond/progress";

type BondInputsProps = {
  currentRank: string;
  targetRank: string;
  currentExp: string;
  targetExp: string;
  onCurrentRankChange: (raw: string) => void;
  onTargetRankChange: (raw: string) => void;
  onCurrentExpChange: (raw: string) => void;
  onTargetExpChange: (raw: string) => void;
  onAddExp: (exp: number) => void;
};

export function BondInputs({
  currentRank,
  targetRank,
  currentExp,
  targetExp,
  onCurrentRankChange,
  onTargetRankChange,
  onCurrentExpChange,
  onTargetExpChange,
  onAddExp,
}: BondInputsProps) {
  const t = useTranslations();

  return (
    <div className="grid grid-cols-2 gap-2">
      <div className="flex flex-col gap-1">
        <Label className="text-xs">{t("tools.bond.student.currentRank")}</Label>

        <Input
          type="number"
          min={1}
          max={MAX_BOND_RANK}
          value={currentRank}
          onChange={(e) => onCurrentRankChange(e.target.value)}
        />
      </div>

      <div className="flex flex-col gap-1">
        <Label className="text-xs">{t("tools.bond.student.targetRank")}</Label>

        <Input
          type="number"
          min={1}
          max={MAX_BOND_RANK}
          value={targetRank}
          placeholder="Any"
          onChange={(e) => onTargetRankChange(e.target.value)}
        />
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-1">
          <Label className="text-xs">
            {t("tools.bond.student.currentExp")}
          </Label>

          <AddBondExpDialog onAdd={onAddExp}>
            <Button
              variant="outline"
              size="icon-xs"
              className="-my-1.5 size-5"
              title={t("tools.bond.student.addExp.button")}
              aria-label={t("tools.bond.student.addExp.button")}
            >
              <PlusIcon />
            </Button>
          </AddBondExpDialog>
        </div>

        <Input
          type="number"
          min={0}
          value={currentExp}
          onChange={(e) => onCurrentExpChange(e.target.value)}
        />
      </div>

      <div className="flex flex-col gap-1">
        <Label className="text-xs">{t("tools.bond.student.targetExp")}</Label>

        <Input
          type="number"
          min={0}
          value={targetExp}
          placeholder="Any"
          onChange={(e) => onTargetExpChange(e.target.value)}
        />
      </div>
    </div>
  );
}
