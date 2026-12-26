"use client";

import { SignInButton, useUser } from "@clerk/nextjs";
import { useConvex, useMutation } from "convex/react";
import { ArrowRightIcon, SaveIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { ScannedGiftsConfirmDialog } from "@/app/[locale]/bond/_components/scanned-gifts-confirm-dialog";
import type { InventoryEntry } from "@/app/[locale]/inventory-scanner/_lib/entries";
import { GameAccountPicker } from "@/components/game-accounts/game-account-picker";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useNewRecordAccount } from "@/hooks/use-game-accounts";
import { useGiftInventoryLabel } from "@/hooks/use-gift-inventory-label";
import { Link, useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics/posthog.client";
import {
  isGiftChoiceBox,
  mergeScannedGifts,
  scannedGiftRows,
  scannedGifts,
} from "@/lib/bond/scanned-gifts";
import { useQueryWithStatus } from "@/lib/convex";
import type { ScopedItem } from "@/lib/inventory-scan/scope";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

const NEW_INVENTORY = "new";

function bondUrl(id: string) {
  return `/bond?inventory=${id}`;
}

export function BondExport({
  entries,
  giftIds,
}: {
  entries: InventoryEntry[];
  giftIds: ReadonlySet<number>;
}) {
  const t = useTranslations();

  const { isSignedIn } = useUser();

  const inventoryLabel = useGiftInventoryLabel();

  const convex = useConvex();

  const router = useRouter();

  const inventories = useQueryWithStatus(
    api.gifts.getOwn,
    isSignedIn ? {} : "skip",
  );

  const createInventory = useMutation(api.gifts.createInventory);
  const updateInventory = useMutation(api.gifts.updateInventory);

  const [target, setTarget] = useState<string>(NEW_INVENTORY);
  const [picked, setPicked] = useState<Id<"gameAccount"> | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const selected =
    target === NEW_INVENTORY
      ? null
      : (inventories.data?.find(({ _id }) => _id === target) ?? null);

  const savedCounts = new Map(
    selected?.gifts.map(({ id, count }) => [
      id,
      count,
    ]),
  );

  const supported = entries.filter(
    ({ item }) =>
      item.group === "gifts" &&
      (isGiftChoiceBox(item) ||
        (item.parcelType === "Item" && giftIds.has(item.itemId))),
  );

  const scanned = scannedGifts(supported, giftIds);
  const included = scanned.gifts.size + (scanned.giftBoxes === null ? 0 : 1);

  function savedCount(item: ScopedItem) {
    if (selected === null) {
      return null;
    }

    if (isGiftChoiceBox(item)) {
      return selected.giftBoxes ?? 0;
    }

    return savedCounts.get(item.itemId) ?? 0;
  }

  const rows = scannedGiftRows(supported, giftIds, savedCount);

  const gameAccount = useNewRecordAccount({
    table: "giftInventory",
    records: inventories.data,
    picked,
  });

  const needsAccount = target === NEW_INVENTORY && !gameAccount;

  async function save() {
    if (needsAccount) {
      return;
    }

    setBusy(true);

    try {
      let id: Id<"giftInventory">;

      if (target === NEW_INVENTORY) {
        id = await createInventory({
          gameAccountId: gameAccount?._id,
          gifts: mergeScannedGifts([], scanned),
          giftBoxes: scanned.giftBoxes ?? 0,
        });

        setTarget(id);
      } else {
        id = target as Id<"giftInventory">;

        const { inventory } = await convex.query(api.gifts.getOwnById, {
          id,
        });

        await updateInventory({
          id,
          gifts: mergeScannedGifts(inventory.gifts, scanned),
          giftBoxes: scanned.giftBoxes ?? undefined,
        });
      }

      track("inventory_scan_exported", {
        exporter: "bond",
        method: target === NEW_INVENTORY ? "new_inventory" : "inventory",
        item_count: included,
        supported_count: supported.length,
      });

      setConfirming(false);

      toast.success(t("tools.inventoryScanner.bond.saved"), {
        action: {
          label: t("tools.inventoryScanner.bond.open"),
          onClick: () => router.push(bondUrl(id)),
        },
      });
    } catch (error) {
      console.error(error);
      toast.error(t("tools.inventoryScanner.bond.failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-medium">{t("tools.inventoryScanner.bond.title")}</h3>

      <p className="text-muted-foreground text-sm">
        {t("tools.inventoryScanner.bond.description")}
      </p>

      <p className="text-sm tabular-nums">
        {t("tools.inventoryScanner.bond.included", {
          count: included,
          total: supported.length,
        })}
      </p>

      {isSignedIn ? (
        <>
          <Select value={target} onValueChange={setTarget}>
            <SelectTrigger
              className="w-full"
              aria-label={t("tools.bond.inventory.select.label")}
            >
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value={NEW_INVENTORY}>
                {t("tools.bond.inventory.select.new")}
              </SelectItem>

              {inventories.data?.map((inventory) => (
                <SelectItem key={inventory._id} value={inventory._id}>
                  {inventoryLabel(inventory)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {target === NEW_INVENTORY && (
            <GameAccountPicker
              table="giftInventory"
              records={inventories.data}
              value={gameAccount?._id}
              onChange={setPicked}
            />
          )}

          <div className="flex gap-2">
            <Button
              className="flex-1"
              disabled={
                busy ||
                included === 0 ||
                inventories.status !== "success" ||
                needsAccount
              }
              onClick={() => setConfirming(true)}
            >
              <SaveIcon />
              {t("tools.inventoryScanner.bond.save")}
            </Button>

            {target !== NEW_INVENTORY && (
              <Button variant="outline" asChild>
                <Link href={bondUrl(target)}>
                  {t("tools.inventoryScanner.bond.open")}
                  <ArrowRightIcon />
                </Link>
              </Button>
            )}
          </div>

          <ScannedGiftsConfirmDialog
            open={confirming}
            onOpenChange={setConfirming}
            rows={rows}
            description={
              selected
                ? t("tools.inventoryScanner.bond.confirmExisting", {
                    name: inventoryLabel(selected),
                  })
                : t("tools.inventoryScanner.bond.confirmNew", {
                    name: gameAccount?.name ?? "",
                  })
            }
            confirmLabel={t("tools.inventoryScanner.bond.save")}
            busy={busy}
            onConfirm={save}
          />
        </>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground text-sm">
            {t("tools.inventoryScanner.bond.signIn")}
          </p>

          <Button variant="outline" asChild>
            <SignInButton mode="modal" oauthFlow="popup" />
          </Button>
        </div>
      )}
    </div>
  );
}
