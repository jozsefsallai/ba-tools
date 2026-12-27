"use client";

import { useTranslations } from "next-intl";
import { type FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { MAX_LAYOUT_NAME_LENGTH } from "@/lib/cafe-planner/saved-layout";

type NameDialogProps = {
  open: boolean;
  name: string;
  onOpenChange: (open: boolean) => void;
  onSubmit: (name: string) => void;
};

export function NameDialog({
  open,
  name: savedName,
  onOpenChange,
  onSubmit,
}: NameDialogProps) {
  const t = useTranslations();

  const [name, setName] = useState(savedName);

  useEffect(() => {
    if (open) {
      setName(savedName);
    }
  }, [
    open,
    savedName,
  ]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (name.trim()) {
      onSubmit(name.trim());
      onOpenChange(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {t("tools.cafePlanner.layouts.renameTitle")}
            </DialogTitle>

            <DialogDescription>
              {t("tools.cafePlanner.layouts.renameDescription")}
            </DialogDescription>
          </DialogHeader>

          <Input
            autoFocus
            aria-label={t("common.name")}
            maxLength={MAX_LAYOUT_NAME_LENGTH}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />

          <DialogFooter>
            <Button type="submit" disabled={!name.trim()}>
              {t("tools.cafePlanner.layouts.renameSubmit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
