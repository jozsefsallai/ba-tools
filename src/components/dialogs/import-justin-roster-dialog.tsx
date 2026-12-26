"use client";

import { FileJsonIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type PropsWithChildren, useRef, useState } from "react";
import { toast } from "sonner";
import type { RosterItem } from "@/app/[locale]/rosters/_lib/roster-items";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { track } from "@/lib/analytics/posthog.client";
import type { LayoutStudent } from "@/lib/data/layout-students";
import {
  type JustinPlannerExportData,
  justinToRosterItems,
} from "@/lib/justin";

export type ImportJustinRosterDialogProps = PropsWithChildren & {
  students: LayoutStudent[];
  onImport: (items: RosterItem[]) => void;
};

export function ImportJustinRosterDialog({
  students,
  onImport,
  children,
}: ImportJustinRosterDialogProps) {
  const t = useTranslations();

  const [jsonImport, setJsonImport] = useState("");

  const closeRef = useRef<HTMLButtonElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  async function pickFile(file: File | undefined) {
    if (!file) {
      return;
    }

    try {
      setJsonImport(await file.text());
    } catch (err) {
      console.error(err);

      toast.error(
        t("tools.roster.editor.importJustinPlanner.toasts.invalidData"),
      );
    }
  }

  function handleImport() {
    try {
      const data = JSON.parse(jsonImport) as JustinPlannerExportData;

      if (data.exportVersion !== 2) {
        toast.error(
          t("tools.roster.editor.importJustinPlanner.toasts.invalidJustinData"),
        );

        return;
      }

      const items = justinToRosterItems(students, data);

      onImport(items);
      closeRef.current?.click();

      track("roster_imported", {
        format: "justin",
        student_count: items.length,
      });

      toast.success(
        t("tools.roster.editor.importJustinPlanner.toasts.success"),
      );
    } catch (err) {
      console.error(err);

      toast.error(
        t("tools.roster.editor.importJustinPlanner.toasts.invalidData"),
      );
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t("tools.roster.editor.importJustinPlanner.title")}
          </DialogTitle>

          <DialogDescription>
            {t("tools.roster.editor.importJustinPlanner.description")}
          </DialogDescription>
        </DialogHeader>

        <Button
          variant="outline"
          size="sm"
          className="self-start justify-self-start"
          onClick={() => fileInput.current?.click()}
        >
          <FileJsonIcon />
          {t("tools.roster.editor.importJustinPlanner.chooseFile")}
        </Button>

        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(event) => {
            void pickFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />

        <Textarea
          autoFocus
          className="h-[200px] resize-none"
          value={jsonImport}
          onChange={(e) => setJsonImport(e.target.value)}
        />

        <DialogFooter>
          <Button type="submit" onClick={handleImport}>
            {t("common.import")}
          </Button>
        </DialogFooter>

        <DialogClose ref={closeRef} />
      </DialogContent>
    </Dialog>
  );
}
