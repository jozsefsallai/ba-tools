"use client";

import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type GiftTotalInputProps = {
  value: number;
  onChange: (value: number) => void;
};

export function GiftTotalInput({ value, onChange }: GiftTotalInputProps) {
  const t = useTranslations();

  return (
    <div className="flex flex-col gap-1 items-end shrink-0">
      <Label className="text-xs">{t("tools.bond.giftCard.total")}</Label>

      <Input
        type="number"
        value={value}
        min={0}
        onClick={(e) => {
          e.currentTarget.select();
        }}
        onChange={(e) => {
          const next = Number(e.target.value);

          onChange(Number.isNaN(next) ? 0 : Math.max(0, next));
        }}
        className={cn("w-16 no-arrows", {
          "border-green-200 shadow-green-200 focus-visible:ring-green-200/50 bg-green-200/10":
            value > 0,
        })}
      />
    </div>
  );
}
