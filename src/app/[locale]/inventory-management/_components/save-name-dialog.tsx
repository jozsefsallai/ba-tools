"use client";

import { useTranslations } from "next-intl";
import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { MAX_SAVE_NAME_LENGTH } from "@/app/[locale]/inventory-management/_lib/saves";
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

type SaveNameDialogProps = {
  open: boolean;
  title: string;
  description: ReactNode;
  initialName: string;
  submitLabel: string;
  onOpenChange: (open: boolean) => void;
  onSubmit: (name: string) => Promise<boolean>;
};

export function SaveNameDialog({
  open,
  title,
  description,
  initialName,
  submitLabel,
  onOpenChange,
  onSubmit,
}: SaveNameDialogProps) {
  const t = useTranslations();

  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setName(initialName);
    }
  }, [
    open,
    initialName,
  ]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (!name.trim() || busy) {
      return;
    }

    setBusy(true);

    const succeeded = await onSubmit(name.trim());

    setBusy(false);

    if (succeeded) {
      onOpenChange(false);
    }
  }

  function handleOpenChange(next: boolean) {
    if (!busy) {
      onOpenChange(next);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>

          <Input
            autoFocus
            value={name}
            maxLength={MAX_SAVE_NAME_LENGTH}
            placeholder={t("tools.inventoryManagement.saves.namePlaceholder")}
            aria-label={t("tools.inventoryManagement.saves.name")}
            onChange={(event) => setName(event.target.value)}
          />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => onOpenChange(false)}
            >
              {t("tools.inventoryManagement.saves.cancel")}
            </Button>

            <Button type="submit" disabled={!name.trim() || busy}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
