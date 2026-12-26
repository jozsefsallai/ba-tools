"use client";

import {
  CopyIcon,
  DownloadIcon,
  ExternalLinkIcon,
  FileJsonIcon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type BaseFile = {
  name: string;
  content: string;
};

type PlannerExportProps = {
  name: string;
  url: string;
  filename: string;
  description: string;
  baseFileHint: string;
  disabled: boolean;
  createFile: () => string;
  updateFile?: (base: string) => string;
  onExport: (method: "download" | "copy", updatedFile: boolean) => void;
  children: ReactNode;
};

export function PlannerExport({
  name,
  url,
  filename,
  description,
  baseFileHint,
  disabled,
  createFile,
  updateFile,
  onExport,
  children,
}: PlannerExportProps) {
  const t = useTranslations();

  const [baseFile, setBaseFile] = useState<BaseFile | null>(null);

  const fileInput = useRef<HTMLInputElement>(null);

  function output() {
    return baseFile && updateFile ? updateFile(baseFile.content) : createFile();
  }

  async function pickBaseFile(file: File | undefined) {
    if (!file || !updateFile) {
      return;
    }

    try {
      const content = await file.text();

      // Checks that the file is one the planner exported
      updateFile(content);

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
      await navigator.clipboard.writeText(output());
      toast.success(t("tools.inventoryScanner.export.copied"));
      onExport("copy", baseFile !== null);
    } catch {
      toast.error(t("tools.inventoryScanner.export.copyFailed"));
    }
  }

  function download() {
    const objectUrl = URL.createObjectURL(
      new Blob(
        [
          output(),
        ],
        {
          type: "application/json",
        },
      ),
    );

    const link = document.createElement("a");

    link.href = objectUrl;
    link.download = baseFile?.name ?? filename;
    link.click();

    onExport("download", baseFile !== null);

    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h3 className="font-medium">{name}</h3>

        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
        >
          {t("tools.inventoryScanner.export.open")}
          <ExternalLinkIcon className="size-3.5" />
        </a>
      </div>

      <p className="text-muted-foreground text-sm">{description}</p>

      {updateFile && (
        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground text-sm">{baseFileHint}</p>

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

      <div className="text-sm tabular-nums">{children}</div>

      <div className="flex gap-2">
        <Button className="flex-1" disabled={disabled} onClick={download}>
          <DownloadIcon />
          {t("tools.inventoryScanner.export.download")}
        </Button>

        <Button variant="outline" disabled={disabled} onClick={copy}>
          <CopyIcon />
          {t("tools.inventoryScanner.export.copy")}
        </Button>
      </div>
    </div>
  );
}
