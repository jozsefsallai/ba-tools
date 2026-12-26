"use client";

import { useTranslations } from "next-intl";
import { BondExport } from "@/app/[locale]/inventory-scanner/_components/bond-export";
import type { InventoryEntry } from "@/app/[locale]/inventory-scanner/_lib/entries";
import { PlannerExport } from "@/components/common/planner-export";
import { track } from "@/lib/analytics/posthog.client";
import { INVENTORY_EXPORTERS } from "@/lib/inventory-scan/exporters";
import type { InventoryExporter } from "@/lib/inventory-scan/exporters/types";

function Exporter({
  exporter,
  entries,
}: {
  exporter: InventoryExporter;
  entries: InventoryEntry[];
}) {
  const t = useTranslations();

  const { update } = exporter;

  const supported = entries.filter(({ item }) => exporter.supports(item));

  const exported = supported.flatMap(({ item, count }) =>
    count === null
      ? []
      : [
          {
            item,
            count,
          },
        ],
  );

  return (
    <PlannerExport
      name={exporter.name}
      url={exporter.url}
      filename={exporter.filename}
      description={t("tools.inventoryScanner.export.justinPlanner")}
      baseFileHint={t("tools.inventoryScanner.export.baseFileHint")}
      disabled={exported.length === 0}
      createFile={() => exporter.export(exported)}
      updateFile={update && ((base) => update(base, exported))}
      onExport={(method, updatedFile) =>
        track("inventory_scan_exported", {
          exporter: exporter.id,
          method,
          item_count: exported.length,
          supported_count: supported.length,
          updated_file: updatedFile,
        })
      }
    >
      {t("tools.inventoryScanner.export.included", {
        count: exported.length,
        total: supported.length,
      })}
    </PlannerExport>
  );
}

export function ExportBar({
  entries,
  giftIds,
}: {
  entries: InventoryEntry[];
  giftIds: ReadonlySet<number>;
}) {
  const t = useTranslations();

  return (
    <section className="flex flex-col gap-5 border-t pt-4">
      <h2 className="font-semibold">
        {t("tools.inventoryScanner.export.title")}
      </h2>

      <BondExport entries={entries} giftIds={giftIds} />

      {INVENTORY_EXPORTERS.map((exporter) => (
        <Exporter key={exporter.id} exporter={exporter} entries={entries} />
      ))}
    </section>
  );
}
