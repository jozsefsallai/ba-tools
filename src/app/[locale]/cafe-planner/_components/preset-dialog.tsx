"use client";

import { useTranslations } from "next-intl";
import {
  useCafeData,
  useCafeName,
} from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cafeAssets } from "@/lib/cafe-planner/assets";
import type { CafePreset } from "@/lib/game-data/contract";

type PresetDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (preset: CafePreset) => void;
};

export function PresetDialog({
  open,
  onOpenChange,
  onSelect,
}: PresetDialogProps) {
  const t = useTranslations();

  const { catalog } = useCafeData();
  const cafeName = useCafeName();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85svh] flex-col sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("tools.cafePlanner.presets.title")}</DialogTitle>

          <DialogDescription>
            {t("tools.cafePlanner.presets.description")}
          </DialogDescription>
        </DialogHeader>

        <ul className="-mx-2 grid min-h-0 grid-cols-2 gap-1 overflow-y-auto sm:grid-cols-3">
          {catalog.presets.map((preset) => (
            <li key={preset.id}>
              <button
                type="button"
                className="flex w-full flex-col gap-1.5 rounded-md p-2 text-left text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                onClick={() => onSelect(preset)}
              >
                {preset.image && (
                  <img
                    alt=""
                    className="aspect-[2/1] w-full rounded-sm bg-muted object-cover"
                    crossOrigin="anonymous"
                    loading="lazy"
                    src={cafeAssets.url(preset.image, "webp")}
                  />
                )}

                {cafeName(preset)}
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
