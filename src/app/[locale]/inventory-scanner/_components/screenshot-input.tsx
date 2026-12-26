"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import type { Upload } from "@/app/[locale]/inventory-scanner/_lib/entries";
import { ScanInput } from "@/components/common/scan-input";

type ScreenshotInputProps = Omit<
  ComponentProps<typeof ScanInput>,
  "uploads" | "shareText" | "liveText"
> & {
  uploads: Upload[];
};

/** The translation key of what went wrong with an upload, if anything. */
function uploadProblem(upload: Upload) {
  if (upload.kind === "video") {
    if (upload.status === "unsupported") {
      return "tools.inventoryScanner.warnings.video.unsupported";
    }

    if (upload.status === "failed") {
      return "tools.inventoryScanner.warnings.video.failed";
    }

    return null;
  }

  if (upload.status === "failed") {
    return "tools.inventoryScanner.input.failed";
  }

  if (upload.status === "done" && !upload.result?.screenshot) {
    return "tools.inventoryScanner.input.noGrid";
  }

  return null;
}

export function ScreenshotInput({ uploads, ...props }: ScreenshotInputProps) {
  const t = useTranslations();

  return (
    <ScanInput
      uploads={uploads.map((upload) => {
        const problem = uploadProblem(upload);

        return {
          ...upload,
          reading: upload.kind === "screenshot" && upload.status === "queued",
          problem: problem && t(problem),
        };
      })}
      shareText={t("tools.inventoryScanner.share.description")}
      liveText={t("tools.inventoryScanner.share.live")}
      {...props}
    />
  );
}
