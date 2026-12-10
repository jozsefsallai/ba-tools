"use client";

import { useTranslations } from "next-intl";
import { type PropsWithChildren, useRef, useState } from "react";
import { toast } from "sonner";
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
import type { LayoutStudent } from "@/lib/data/layout-students";
import {
  importJustinPlannerData,
  type JustinPlannerExportData,
} from "@/lib/justin";

export type ImportJustinPlannerDataDialogProps = PropsWithChildren & {
  students: LayoutStudent[];
};

export function ImportJustinPlannerDataDialog({
  students,
  children,
}: ImportJustinPlannerDataDialogProps) {
  const t = useTranslations();
  const [jsonImport, setJsonImport] = useState("");

  const closeRef = useRef<HTMLButtonElement>(null);

  function onWantsToImportStudentData() {
    try {
      const data = JSON.parse(jsonImport) as JustinPlannerExportData;

      if (data.exportVersion !== 2) {
        toast.error(
          t("common.dialogs.importJustinPlannerData.toasts.invalidJustinData"),
        );
      }

      importJustinPlannerData(students, data);
      closeRef.current?.click();

      toast.success(t("common.dialogs.importJustinPlannerData.toasts.success"));
    } catch (err) {
      console.error(err);
      toast.error(
        t("common.dialogs.importJustinPlannerData.toasts.invalidData"),
      );
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t("common.dialogs.importJustinPlannerData.title")}
          </DialogTitle>
          <DialogDescription>
            {t("common.dialogs.importJustinPlannerData.description")}
          </DialogDescription>
        </DialogHeader>

        <Textarea
          autoFocus
          className="h-[200px] resize-none"
          value={jsonImport}
          onChange={(e) => setJsonImport(e.target.value)}
        />

        <DialogFooter>
          <Button type="submit" onClick={onWantsToImportStudentData}>
            {t("common.import")}
          </Button>
        </DialogFooter>

        <DialogClose ref={closeRef} />
      </DialogContent>
    </Dialog>
  );
}
