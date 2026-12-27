"use client";

import { SignInButton, useUser } from "@clerk/nextjs";
import { useConvex, useMutation } from "convex/react";
import { ArrowRightIcon, SaveIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { ScannedGiftsConfirmDialog } from "@/app/[locale]/bond/_components/scanned-gifts-confirm-dialog";
import { GiftInventoryPicker } from "@/app/[locale]/inventory-scanner/_components/gift-inventory-picker";
import type { InventoryEntry } from "@/app/[locale]/inventory-scanner/_lib/entries";
import { Button } from "@/components/ui/button";
import { useGiftInventoryLabel } from "@/hooks/use-gift-inventory-label";
import { useGiftInventoryTarget } from "@/hooks/use-gift-inventory-target";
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

  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const target = useGiftInventoryTarget(inventories.data, picked);

  const { account, inventory: selected } = target;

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
    if (!selected) {
      return null;
    }

    if (isGiftChoiceBox(item)) {
      return selected.giftBoxes ?? 0;
    }

    return savedCounts.get(item.itemId) ?? 0;
  }

  const rows = scannedGiftRows(supported, giftIds, savedCount);

  async function save() {
    if (!account && !selected) {
      return;
    }

    setBusy(true);

    try {
      let id: Id<"giftInventory">;

      if (selected) {
        id = selected._id;

        const { inventory } = await convex.query(api.gifts.getOwnById, {
          id,
        });

        await updateInventory({
          id,
          gifts: mergeScannedGifts(inventory.gifts, scanned),
          giftBoxes: scanned.giftBoxes ?? undefined,
        });
      } else {
        id = await createInventory({
          gameAccountId: account?._id,
          gifts: mergeScannedGifts([], scanned),
          giftBoxes: scanned.giftBoxes ?? 0,
        });
      }

      track("inventory_scan_exported", {
        exporter: "bond",
        method: selected ? "inventory" : "new_inventory",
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
          <GiftInventoryPicker target={target} onChange={setPicked} />

          <div className="flex gap-2">
            <Button
              className="flex-1"
              disabled={busy || included === 0 || (!account && !selected)}
              onClick={() => setConfirming(true)}
            >
              <SaveIcon />
              {t("tools.inventoryScanner.bond.save")}
            </Button>

            {selected && (
              <Button variant="outline" asChild>
                <Link href={bondUrl(selected._id)}>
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
                    name: account?.name ?? "",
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
