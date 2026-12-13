"use client";

import { useTranslations } from "next-intl";
import { type PropsWithChildren, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { timelineStorage } from "@/lib/storage/timeline";

export type ExportTimelineDataDialogProps = PropsWithChildren & {
  onBeforeLoad?: () => void;
};

export function ExportTimelineDataDialog({
  onBeforeLoad,
  children,
}: ExportTimelineDataDialogProps) {
  const t = useTranslations();

  const [json, setJson] = useState("");

  function handleOpenChange(open: boolean) {
    if (open) {
      onBeforeLoad?.();
    }

    setJson(JSON.stringify(timelineStorage.get()));
  }

  return (
    <Dialog onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t("common.dialogs.exportTimelineData.title")}
          </DialogTitle>

          <DialogDescription>
            {t("common.dialogs.exportTimelineData.description")}
          </DialogDescription>
        </DialogHeader>

        <Textarea
          value={json}
          onClick={(e) => e.currentTarget.select()}
          readOnly
          autoFocus
          className="h-[200px] resize-none"
        />
      </DialogContent>
    </Dialog>
  );
}
