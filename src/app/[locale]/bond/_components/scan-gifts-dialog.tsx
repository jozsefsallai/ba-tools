"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useMemo, useState } from "react";
import { ScannedGiftsConfirmDialog } from "@/app/[locale]/bond/_components/scanned-gifts-confirm-dialog";
import { CheckList } from "@/app/[locale]/inventory-scanner/_components/check-list";
import { InventorySection } from "@/app/[locale]/inventory-scanner/_components/inventory-section";
import { ScanWarnings } from "@/app/[locale]/inventory-scanner/_components/scan-warnings";
import { ScreenshotInput } from "@/app/[locale]/inventory-scanner/_components/screenshot-input";
import { ScreenshotViewer } from "@/app/[locale]/inventory-scanner/_components/screenshot-viewer";
import { ScanInstructions } from "@/app/[locale]/inventory-scanner/_components/start-guide";
import { useInventoryScan } from "@/app/[locale]/inventory-scanner/_lib/use-inventory-scan";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import type { GiftCounts } from "@/lib/bond/gift-utils";
import {
  isGiftChoiceBox,
  type ScannedGifts,
  scannedGiftRows,
  scannedGifts,
} from "@/lib/bond/scanned-gifts";
import type { ScopedItem } from "@/lib/inventory-scan/scope";

const GROUPS = [
  "gifts",
] as const;

export type CurrentGiftCounts = {
  gifts: GiftCounts;
  giftBoxes: number;
  inInventory: boolean;
};

type ScanGiftsDialogProps = {
  items: ScopedItem[];
  current: CurrentGiftCounts;
  onApply: (gifts: ScannedGifts) => void;
  children: ReactNode;
};

type ScanGiftsProps = Omit<ScanGiftsDialogProps, "children"> & {
  giftIds: ReadonlySet<number>;
};

function ScanGifts({ items, giftIds, current, onApply }: ScanGiftsProps) {
  const t = useTranslations();

  const [confirming, setConfirming] = useState(false);

  const scan = useInventoryScan(items, "bond");

  const {
    uploads,
    screenshots,
    pending,
    progress,
    batch,
    entries,
    live,
    inventory,
    toCheck,
  } = scan;

  const scanned = scannedGifts(entries, giftIds);

  const rows = scannedGiftRows(entries, giftIds, (item) =>
    isGiftChoiceBox(item)
      ? current.giftBoxes
      : (current.gifts[item.itemId] ?? 0),
  );

  const input = (
    <ScreenshotInput
      uploads={uploads}
      onAdd={scan.add}
      onShare={scan.shareScreen}
      onStopSharing={scan.stopSharing}
      onView={scan.viewUpload}
      onRemove={scan.remove}
      onClear={scan.clear}
    />
  );

  return (
    <>
      {uploads.length === 0 ? (
        <div className="flex min-h-0 flex-col gap-5 overflow-y-auto">
          <section className="flex flex-col gap-2">
            <p className="text-sm">{t("tools.bond.scan.instructions")}</p>
            <ScanInstructions />
          </section>

          {input}
        </div>
      ) : (
        <div className="grid min-h-0 items-start gap-x-6 gap-y-5 overflow-y-auto md:grid-cols-[18rem_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-4">
            {input}

            {pending > 0 && (
              <div className="flex flex-col gap-2">
                <Progress value={(progress / batch.length) * 100} />

                <p className="text-muted-foreground text-sm tabular-nums">
                  {t("tools.inventoryScanner.input.progress", {
                    done: Math.floor(progress),
                    total: batch.length,
                  })}
                </p>
              </div>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <ScanWarnings scan={scan} groups={GROUPS} />

            {!live && inventory && toCheck.length > 0 && (
              <CheckList
                entries={toCheck}
                screenshots={screenshots}
                onChange={scan.edit}
                onConfirm={scan.confirm}
                onView={scan.setViewed}
              />
            )}

            <InventorySection
              group="gifts"
              entries={entries}
              onChange={scan.edit}
              onView={scan.viewEntry}
              label={scan.label}
            />
          </div>
        </div>
      )}

      <DialogFooter className="items-center gap-3 border-t pt-4 sm:justify-between">
        <p className="text-muted-foreground text-sm">
          {t("tools.bond.scan.applyHint", {
            count: rows.length,
          })}
        </p>

        <Button
          disabled={live || pending > 0 || rows.length === 0}
          onClick={() => setConfirming(true)}
        >
          {t("tools.bond.scan.apply")}
        </Button>
      </DialogFooter>

      <ScannedGiftsConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        rows={rows}
        description={t(
          current.inInventory
            ? "tools.bond.scan.confirm.descriptionInventory"
            : "tools.bond.scan.confirm.description",
        )}
        confirmLabel={t("tools.bond.scan.apply")}
        onConfirm={() => {
          setConfirming(false);
          onApply(scanned);
        }}
      />

      <ScreenshotViewer
        screenshots={screenshots}
        viewed={scan.viewed}
        onView={scan.setViewed}
      />
    </>
  );
}

export function ScanGiftsDialog({
  items,
  current,
  onApply,
  children,
}: ScanGiftsDialogProps) {
  const t = useTranslations();

  const [open, setOpen] = useState(false);

  const giftIds = useMemo(
    () => new Set(items.map(({ itemId }) => itemId)),
    [
      items,
    ],
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent
        className="flex max-h-[90svh] flex-col sm:max-w-5xl"
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{t("tools.bond.scan.title")}</DialogTitle>

          <DialogDescription>
            {t("tools.bond.scan.description")}
          </DialogDescription>
        </DialogHeader>

        {open && (
          <ScanGifts
            items={items}
            giftIds={giftIds}
            current={current}
            onApply={(gifts) => {
              onApply(gifts);
              setOpen(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
