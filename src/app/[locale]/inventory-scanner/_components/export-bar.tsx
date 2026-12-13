"use client";

import {
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  FileJsonIcon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { BondExport } from "@/app/[locale]/inventory-scanner/_components/bond-export";
import type { InventoryEntry } from "@/app/[locale]/inventory-scanner/_lib/entries";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics/posthog.client";
import { INVENTORY_EXPORTERS } from "@/lib/inventory-scan/exporters";
import type {
  ExportEntry,
  InventoryExporter,
} from "@/lib/inventory-scan/exporters/types";

type BaseFile = {
  name: string;
  content: string;
};

function Exporter({
  exporter,
  entries,
}: {
  exporter: InventoryExporter;
  entries: InventoryEntry[];
}) {
  const t = useTranslations();

  const fileInput = useRef<HTMLInputElement>(null);

  const [baseFile, setBaseFile] = useState<BaseFile | null>(null);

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

  function trackExport(method: "download" | "copy") {
    track("inventory_scan_exported", {
      exporter: exporter.id,
      method,
      item_count: exported.length,
      supported_count: supported.length,
      updated_file: baseFile !== null,
    });
  }

  function output(counts: ExportEntry[]) {
    return baseFile && exporter.update
      ? exporter.update(baseFile.content, counts)
      : exporter.export(counts);
  }

  async function pickBaseFile(file: File | undefined) {
    if (!file || !exporter.update) {
      return;
    }

    try {
      const content = await file.text();

      // Checks that the file is one the planner exported
      exporter.update(content, []);

      setBaseFile({
        name: file.name,
        content,
      });
    } catch {
      toast.error(t("tools.inventoryScanner.export.baseFileInvalid"));
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(output(exported));
      toast.success(t("tools.inventoryScanner.export.copied"));
      trackExport("copy");
    } catch {
      toast.error(t("tools.inventoryScanner.export.copyFailed"));
    }
  }

  function download() {
    const url = URL.createObjectURL(
      new Blob(
        [
          output(exported),
        ],
        {
          type: "application/json",
        },
      ),
    );

    const link = document.createElement("a");

    link.href = url;
    link.download = baseFile?.name ?? exporter.filename;
    link.click();

    trackExport("download");

    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h3 className="font-medium">{exporter.name}</h3>

        <a
          href={exporter.url}
          target="_blank"
          rel="noreferrer"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
        >
          {t("tools.inventoryScanner.export.open")}
          <ExternalLinkIcon className="size-3.5" />
        </a>
      </div>

      <p className="text-muted-foreground text-sm">
        {t("tools.inventoryScanner.export.justinPlanner")}
      </p>

      {exporter.update && (
        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground text-sm">
            {t("tools.inventoryScanner.export.baseFileHint")}
          </p>

          {baseFile ? (
            <div className="flex items-center gap-2 text-sm">
              <FileJsonIcon className="text-muted-foreground size-4 shrink-0" />

              <span className="min-w-0 truncate">
                {t("tools.inventoryScanner.export.baseFileSelected", {
                  name: baseFile.name,
                })}
              </span>

              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={t("tools.inventoryScanner.export.baseFileRemove")}
                onClick={() => setBaseFile(null)}
              >
                <XIcon />
              </Button>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() => fileInput.current?.click()}
            >
              <FileJsonIcon />
              {t("tools.inventoryScanner.export.baseFile")}
            </Button>
          )}

          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(event) => {
              void pickBaseFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </div>
      )}

      <p className="text-sm tabular-nums">
        {t("tools.inventoryScanner.export.included", {
          count: exported.length,
          total: supported.length,
        })}
      </p>

      <div className="flex gap-2">
        <Button
          className="flex-1"
          disabled={exported.length === 0}
          onClick={download}
        >
          <DownloadIcon />
          {t("tools.inventoryScanner.export.download")}
        </Button>

        <Button
          variant="outline"
          disabled={exported.length === 0}
          onClick={copy}
        >
          <CopyIcon />
          {t("tools.inventoryScanner.export.copy")}
        </Button>
      </div>
    </div>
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
