"use client";

import { ArrowRightIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { GameItemIcon } from "@/components/common/game-item-icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { itemName, type ScopedItem } from "@/lib/inventory-scan/scope";
import { cn } from "@/lib/utils";

export type ScannedGiftRow = {
  item: ScopedItem;
  count: number;
  previous: number | null;
};

type ScannedGiftsConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rows: ScannedGiftRow[];
  description: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
};

export function ScannedGiftsConfirmDialog({
  open,
  onOpenChange,
  rows,
  description,
  confirmLabel,
  busy = false,
  onConfirm,
}: ScannedGiftsConfirmDialogProps) {
  const t = useTranslations();

  const locale = useLocale();

  const changed = rows.filter(
    ({ count, previous }) => previous !== null && previous !== count,
  ).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85svh] flex-col sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t("tools.bond.scan.confirm.title")}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <p className="text-sm tabular-nums">
          {t("tools.bond.scan.confirm.summary", {
            count: rows.length,
            changed,
          })}
        </p>

        <ul className="grid min-h-0 grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-x-4 gap-y-1.5 overflow-y-auto">
          {rows.map(({ item, count, previous }) => {
            const name = itemName(item, locale);

            const isChanged = previous !== null && previous !== count;

            return (
              <li
                key={`${item.parcelType}:${item.itemId}`}
                className={cn(
                  "flex items-center gap-2 rounded-md px-1.5 py-1",
                  isChanged && "bg-accent",
                )}
              >
                <GameItemIcon
                  iconName={item.iconName}
                  rarity={item.rarity}
                  alt=""
                  className="h-8 w-10 shrink-0"
                />

                <span className="min-w-0 flex-1 truncate text-sm" title={name}>
                  {name}
                </span>

                <span className="flex shrink-0 items-center gap-1 text-sm tabular-nums">
                  {isChanged && (
                    <>
                      <span className="text-muted-foreground">{previous}</span>
                      <ArrowRightIcon className="text-muted-foreground size-3" />
                    </>
                  )}

                  <span className={cn(isChanged && "font-semibold")}>
                    {count}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("tools.bond.scan.confirm.back")}
          </Button>

          <Button disabled={busy} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
