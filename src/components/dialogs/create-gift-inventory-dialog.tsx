"use client";

import { useTranslations } from "next-intl";
import { type PropsWithChildren, useRef, useState } from "react";
import { GameAccountPicker } from "@/components/game-accounts/game-account-picker";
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
import {
  type LinkableRecord,
  useNewRecordAccount,
} from "@/hooks/use-game-accounts";
import type { Id } from "~convex/dataModel";

export type CreateGiftInventoryDialogProps = PropsWithChildren<{
  inventories: LinkableRecord[] | undefined;
  onCreate: (gameAccountId: Id<"gameAccount">) => Promise<void>;
}>;

export function CreateGiftInventoryDialog({
  inventories,
  onCreate,
  children,
}: CreateGiftInventoryDialogProps) {
  const t = useTranslations();

  const [picked, setPicked] = useState<Id<"gameAccount"> | null>(null);

  const closeRef = useRef<HTMLButtonElement>(null);

  const gameAccount = useNewRecordAccount({
    table: "giftInventory",
    records: inventories,
    picked,
  });

  async function handleCreate() {
    if (!gameAccount) {
      return;
    }

    await onCreate(gameAccount._id);
    closeRef.current?.click();
  }

  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t("common.dialogs.createGiftInventory.title")}
          </DialogTitle>

          <DialogDescription>
            {t("common.dialogs.createGiftInventory.description")}
          </DialogDescription>
        </DialogHeader>

        <GameAccountPicker
          table="giftInventory"
          records={inventories}
          value={gameAccount?._id}
          onChange={setPicked}
        />

        <DialogFooter>
          <DialogClose ref={closeRef} />

          <Button
            type="submit"
            disabled={!inventories || !gameAccount}
            onClick={handleCreate}
          >
            {t("common.create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
