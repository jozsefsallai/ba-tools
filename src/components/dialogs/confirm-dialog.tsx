"use client";

import { useTranslations } from "next-intl";
import { type PropsWithChildren, useRef, useState } from "react";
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

export type ConfirmDialogProps = PropsWithChildren<{
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  confirmVariant?: "default" | "destructive";
  onConfirm?: () => any;
  onCancel?: () => any;
}>;

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmText,
  cancelText,
  confirmVariant = "default",
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
  const t = useTranslations();

  const [inProgress, setInProgress] = useState(false);

  const closeRef = useRef<HTMLButtonElement>(null);

  const finalConfirmText = confirmText ?? t("common.dialogs.confirm.confirm");
  const finalCancelText = cancelText ?? t("common.dialogs.confirm.cancel");

  async function runAndClose(action: (() => unknown) | undefined) {
    if (inProgress) {
      return;
    }

    setInProgress(true);
    await action?.();
    setInProgress(false);

    closeRef.current?.click();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {children && <DialogTrigger asChild>{children}</DialogTrigger>}

      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <DialogClose ref={closeRef} />

          <Button
            variant={confirmVariant}
            onClick={() => runAndClose(onConfirm)}
            disabled={inProgress}
          >
            {finalConfirmText}
          </Button>

          <Button
            variant="outline"
            onClick={() => runAndClose(onCancel)}
            disabled={inProgress}
          >
            {finalCancelText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
