"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { CheckList } from "@/app/[locale]/inventory-scanner/_components/check-list";
import { ExportBar } from "@/app/[locale]/inventory-scanner/_components/export-bar";
import { InventorySection } from "@/app/[locale]/inventory-scanner/_components/inventory-section";
import { ScanWarnings } from "@/app/[locale]/inventory-scanner/_components/scan-warnings";
import { ScreenshotInput } from "@/app/[locale]/inventory-scanner/_components/screenshot-input";
import { ScreenshotViewer } from "@/app/[locale]/inventory-scanner/_components/screenshot-viewer";
import {
  ScanInstructions,
  StartGuide,
} from "@/app/[locale]/inventory-scanner/_components/start-guide";
import { useInventoryScan } from "@/app/[locale]/inventory-scanner/_lib/use-inventory-scan";
import { Progress } from "@/components/ui/progress";
import { SCAN_GROUPS, type ScopedItem } from "@/lib/inventory-scan/scope";

export function InventoryScanner({
  items,
  giftIds,
}: {
  items: ScopedItem[];
  /** The gifts the bond tool has */
  giftIds: number[];
}) {
  const t = useTranslations();

  const scan = useInventoryScan(items, "scanner");

  const bondGiftIds = useMemo(
    () => new Set(giftIds),
    [
      giftIds,
    ],
  );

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

  if (uploads.length === 0) {
    return (
      <div className="grid gap-x-8 gap-y-8 lg:grid-cols-2">
        {input}
        <StartGuide items={items} />
      </div>
    );
  }

  return (
    <div className="grid items-start gap-x-8 gap-y-6 xl:grid-cols-[21rem_minmax(0,1fr)]">
      <aside className="flex min-w-0 flex-col gap-4 xl:sticky xl:top-4 xl:max-h-[calc(100svh-2rem)] xl:overflow-y-auto">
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

        <ExportBar entries={entries} giftIds={bondGiftIds} />

        <details className="border-t pt-4">
          <summary className="cursor-pointer font-semibold">
            {t("tools.inventoryScanner.instructions.title")}
          </summary>

          <div className="pt-3">
            <ScanInstructions />
          </div>
        </details>
      </aside>

      <div className="flex min-w-0 flex-col gap-6">
        <ScanWarnings scan={scan} groups={SCAN_GROUPS} />

        {!live && inventory && toCheck.length > 0 && (
          <CheckList
            entries={toCheck}
            screenshots={screenshots}
            onChange={scan.edit}
            onConfirm={scan.confirm}
            onView={scan.setViewed}
          />
        )}

        <div className="grid grid-cols-[repeat(auto-fill,17.25rem)] gap-x-6 gap-y-8">
          {SCAN_GROUPS.map((group) => {
            const members = entries.filter(({ item }) => item.group === group);

            return members.length > 0 ? (
              <InventorySection
                key={group}
                group={group}
                entries={members}
                onChange={scan.edit}
                onView={scan.viewEntry}
                label={scan.label}
              />
            ) : null;
          })}
        </div>

        <p className="text-muted-foreground max-w-prose text-sm">
          {t("tools.inventoryScanner.review.legend")}
        </p>
      </div>

      <ScreenshotViewer
        screenshots={screenshots}
        viewed={scan.viewed}
        onView={scan.setViewed}
      />
    </div>
  );
}
