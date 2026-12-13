"use client";

import { TriangleAlertIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { missingText } from "@/app/[locale]/inventory-scanner/_components/inventory-section";
import type { InventoryEntry } from "@/app/[locale]/inventory-scanner/_lib/entries";
import type { InventoryScan } from "@/app/[locale]/inventory-scanner/_lib/use-inventory-scan";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { MissingSpot } from "@/lib/inventory-scan/merge";
import { itemName, type ScanGroup } from "@/lib/inventory-scan/scope";

// Names to list before shortening to a number
const MAX_LISTED_UNKNOWN = 12;

type SpotGroup = {
  spot: MissingSpot;
  entries: InventoryEntry[];
};

type MissingSpotRowProps = SpotGroup &
  Pick<InventoryScan, "label" | "viewScreenshot">;

/** Groups items by the place in the screenshots they would be in. */
function missingSpots(entries: InventoryEntry[]) {
  const spots = new Map<string, SpotGroup>();

  for (const entry of entries) {
    const spot = entry.missing ?? {
      previous: null,
      next: null,
    };

    const key = `${spot.previous}:${spot.next}`;
    const existing = spots.get(key);

    if (existing) {
      existing.entries.push(entry);
    } else {
      spots.set(key, {
        spot,
        entries: [
          entry,
        ],
      });
    }
  }

  return [
    ...spots.values(),
  ];
}

/** Where in the screenshots some unknown items would be, and which they are. */
function MissingSpotRow({
  spot,
  entries,
  label,
  viewScreenshot,
}: MissingSpotRowProps) {
  const t = useTranslations();

  const locale = useLocale();

  return (
    <li className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-foreground font-medium">
          {missingText(t, spot, label)}
        </span>

        {spot.previous !== null && (
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0"
            onClick={() => viewScreenshot(spot.previous)}
          >
            {t("tools.inventoryScanner.missing.show", {
              name: label(spot.previous),
            })}
          </Button>
        )}

        {spot.next !== null && (
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0"
            onClick={() => viewScreenshot(spot.next)}
          >
            {t("tools.inventoryScanner.missing.show", {
              name: label(spot.next),
            })}
          </Button>
        )}
      </div>

      <p>
        {entries
          .slice(0, MAX_LISTED_UNKNOWN)
          .map((entry) => itemName(entry.item, locale))
          .join(", ")}

        {entries.length > MAX_LISTED_UNKNOWN &&
          t("tools.inventoryScanner.missing.more", {
            count: entries.length - MAX_LISTED_UNKNOWN,
          })}
      </p>
    </li>
  );
}

/** What went wrong reading the uploads, and which items they skip. */
export function ScanWarnings({
  scan,
  groups,
}: {
  scan: InventoryScan;
  /** The kinds of items being scanned for */
  groups: readonly ScanGroup[];
}) {
  const t = useTranslations();

  const {
    finished,
    failed,
    failedVideos,
    live,
    nothingSupported,
    inventory,
    unknown,
    label,
    viewScreenshot,
  } = scan;

  return (
    <>
      {finished && failed > 0 && (
        <Alert variant="destructive">
          <TriangleAlertIcon />

          <AlertTitle>
            {t("tools.inventoryScanner.warnings.failed.title", {
              count: failed,
            })}
          </AlertTitle>

          <AlertDescription>
            {t("tools.inventoryScanner.warnings.failed.description")}
          </AlertDescription>
        </Alert>
      )}

      {failedVideos.length > 0 && (
        <Alert variant="destructive">
          <TriangleAlertIcon />

          <AlertTitle>
            {t("tools.inventoryScanner.warnings.video.title", {
              count: failedVideos.length,
            })}
          </AlertTitle>

          <AlertDescription>
            <ul className="flex flex-col gap-1">
              {failedVideos.map(({ video, problem }) => (
                <li key={video.id}>
                  <span className="font-medium">{video.name}</span>
                  {": "}
                  {t(`tools.inventoryScanner.warnings.video.${problem}`)}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {!live && nothingSupported && (
        <Alert>
          <TriangleAlertIcon />

          <AlertTitle>
            {t("tools.inventoryScanner.warnings.unsupported.title")}
          </AlertTitle>

          <AlertDescription>
            {t("tools.inventoryScanner.warnings.unsupported.description", {
              items: groups
                .map((group) => t(`tools.inventoryScanner.groups.${group}`))
                .join(", "),
            })}
          </AlertDescription>
        </Alert>
      )}

      {!live && inventory && !inventory.defaultOrder && (
        <Alert>
          <TriangleAlertIcon />

          <AlertTitle>
            {t("tools.inventoryScanner.warnings.order.title")}
          </AlertTitle>

          <AlertDescription>
            {t("tools.inventoryScanner.warnings.order.description")}
          </AlertDescription>
        </Alert>
      )}

      {!live &&
        inventory?.defaultOrder &&
        !nothingSupported &&
        unknown.length > 0 && (
          <Alert>
            <TriangleAlertIcon />

            <AlertTitle>
              {t("tools.inventoryScanner.warnings.unknown.title", {
                count: unknown.length,
              })}
            </AlertTitle>

            <AlertDescription>
              <p>{t("tools.inventoryScanner.warnings.unknown.description")}</p>

              <ul className="mt-1 flex w-full flex-col gap-2">
                {missingSpots(unknown).map(({ spot, entries: missed }) => (
                  <MissingSpotRow
                    key={`${spot.previous}:${spot.next}`}
                    spot={spot}
                    entries={missed}
                    label={label}
                    viewScreenshot={viewScreenshot}
                  />
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}
    </>
  );
}
