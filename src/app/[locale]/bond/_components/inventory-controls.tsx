"use client";

import {
  EditIcon,
  PlusIcon,
  SaveIcon,
  ScanLineIcon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import {
  type CurrentGiftCounts,
  ScanGiftsDialog,
} from "@/app/[locale]/bond/_components/scan-gifts-dialog";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { CreateGiftInventoryDialog } from "@/components/dialogs/create-gift-inventory-dialog";
import { RenameGiftInventoryDialog } from "@/components/dialogs/rename-gift-inventory-dialog";
import { EditGameAccountDialog } from "@/components/game-accounts/game-account-dialogs";
import { LegacyNotice } from "@/components/game-accounts/legacy-notice";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useGameAccounts } from "@/hooks/use-game-accounts";
import { useGiftInventoryLabel } from "@/hooks/use-gift-inventory-label";
import type { ScannedGifts } from "@/lib/bond/scanned-gifts";
import type { ScopedItem } from "@/lib/inventory-scan/scope";
import type { Doc, Id } from "~convex/dataModel";

const NONE = "_";

type ToolbarTooltipProps = {
  label: string;
  children: ReactNode;
};

type InventoryRowProps = {
  inventories: Doc<"giftInventory">[] | undefined;
  selectedInventoryId: Id<"giftInventory"> | null;
  inventoryName: string;
  busy: boolean;
  scanItems: ScopedItem[];
  currentGiftCounts: CurrentGiftCounts;
  onSelect: (id: Id<"giftInventory"> | null) => void;
  onCreate: (gameAccountId: Id<"gameAccount">) => Promise<void>;
  onRename: (name: string) => Promise<void>;
  onScanApply: (scanned: ScannedGifts) => void;
  onSave: () => Promise<void>;
  onDelete: () => Promise<void>;
};

export type TargetOption = {
  targetId: Id<"giftTarget">;
  studentName: string;
};

type TargetRowProps = {
  targets: TargetOption[];
  selectedTargetId: Id<"giftTarget"> | null;
  selectedStudentName: string | undefined;
  disabled: boolean;
  canCreate: boolean;
  busy: boolean;
  onSelect: (id: Id<"giftTarget"> | null) => void;
  onCreate: () => Promise<void>;
  onDelete: () => Promise<void>;
};

function ToolbarTooltip({ label, children }: ToolbarTooltipProps) {
  return (
    <Tooltip>
      {children}

      <TooltipContent className="text-center">{label}</TooltipContent>
    </Tooltip>
  );
}

function EditAccountButton({
  gameAccountId,
  disabled,
}: {
  gameAccountId: Id<"gameAccount">;
  disabled: boolean;
}) {
  const t = useTranslations();

  const { accounts } = useGameAccounts();

  const [editing, setEditing] = useState(false);

  const account = accounts?.find(({ _id }) => _id === gameAccountId);

  return (
    <ToolbarTooltip label={t("common.gameAccounts.edit")}>
      <TooltipTrigger asChild>
        <Button
          variant="outline"
          disabled={disabled || !account}
          aria-label={t("common.gameAccounts.edit")}
          onClick={() => setEditing(true)}
        >
          <EditIcon />
        </Button>
      </TooltipTrigger>

      {account && (
        <EditGameAccountDialog
          account={account}
          open={editing}
          onOpenChange={setEditing}
        />
      )}
    </ToolbarTooltip>
  );
}

export function InventoryRow({
  inventories,
  selectedInventoryId,
  inventoryName,
  busy,
  scanItems,
  currentGiftCounts,
  onSelect,
  onCreate,
  onRename,
  onScanApply,
  onSave,
  onDelete,
}: InventoryRowProps) {
  const t = useTranslations();

  const inventoryLabel = useGiftInventoryLabel();

  const selectedInventory = inventories?.find(
    ({ _id }) => _id === selectedInventoryId,
  );

  return (
    <div className="flex flex-col gap-2">
      <Label className="text-xs" htmlFor="gift-inventory">
        {t("tools.bond.inventory.select.label")}
      </Label>

      <div className="flex flex-col md:flex-row gap-2 items-center">
        <Select
          value={selectedInventoryId ?? NONE}
          onValueChange={(value) =>
            onSelect(value === NONE ? null : (value as Id<"giftInventory">))
          }
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value={NONE}>
              {t("tools.bond.inventory.select.none")}
            </SelectItem>

            {inventories?.map((inventory) => (
              <SelectItem key={inventory._id} value={inventory._id}>
                {inventoryLabel(inventory)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex gap-2 items-center justify-between w-full md:w-auto">
          <ToolbarTooltip label={t("tools.bond.inventory.select.new")}>
            <CreateGiftInventoryDialog
              inventories={inventories}
              onCreate={onCreate}
            >
              <TooltipTrigger asChild>
                <Button variant="outline" disabled={busy}>
                  <PlusIcon />
                </Button>
              </TooltipTrigger>
            </CreateGiftInventoryDialog>
          </ToolbarTooltip>

          {selectedInventory?.gameAccountId ? (
            <EditAccountButton
              gameAccountId={selectedInventory.gameAccountId}
              disabled={busy}
            />
          ) : (
            <ToolbarTooltip label={t("tools.bond.inventory.select.rename")}>
              <RenameGiftInventoryDialog
                current={inventoryName}
                onRename={onRename}
              >
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    disabled={busy || !selectedInventoryId}
                  >
                    <EditIcon />
                  </Button>
                </TooltipTrigger>
              </RenameGiftInventoryDialog>
            </ToolbarTooltip>
          )}

          <ToolbarTooltip label={t("tools.bond.scan.button")}>
            <ScanGiftsDialog
              items={scanItems}
              current={currentGiftCounts}
              onApply={onScanApply}
            >
              <TooltipTrigger asChild>
                <Button variant="outline" disabled={busy}>
                  <ScanLineIcon />
                </Button>
              </TooltipTrigger>
            </ScanGiftsDialog>
          </ToolbarTooltip>

          <ToolbarTooltip label={t("tools.bond.inventory.select.save")}>
            <TooltipTrigger asChild>
              <Button
                disabled={busy || !selectedInventoryId}
                onClick={() => onSave()}
              >
                <SaveIcon />
              </Button>
            </TooltipTrigger>
          </ToolbarTooltip>

          <ToolbarTooltip label={t("tools.bond.inventory.select.delete")}>
            <ConfirmDialog
              title={t("tools.bond.dialogs.deleteInventory.title")}
              description={t("tools.bond.dialogs.deleteInventory.description")}
              confirmVariant="destructive"
              onConfirm={onDelete}
            >
              <TooltipTrigger asChild>
                <Button
                  variant="destructive"
                  disabled={busy || !selectedInventoryId}
                >
                  <XIcon />
                </Button>
              </TooltipTrigger>
            </ConfirmDialog>
          </ToolbarTooltip>
        </div>
      </div>

      <LegacyNotice table="giftInventory" records={inventories} />
    </div>
  );
}

export function TargetRow({
  targets,
  selectedTargetId,
  selectedStudentName,
  disabled,
  canCreate,
  busy,
  onSelect,
  onCreate,
  onDelete,
}: TargetRowProps) {
  const t = useTranslations();

  const studentName = selectedStudentName ?? t("common.notAvailable");

  return (
    <div className="flex flex-col gap-2">
      <Label className="text-xs" htmlFor="gift-target">
        {t("tools.bond.inventory.target.label")}
      </Label>

      <div className="flex gap-2 items-center">
        <Select
          value={selectedTargetId ?? NONE}
          onValueChange={(value) =>
            onSelect(value === NONE ? null : (value as Id<"giftTarget">))
          }
          disabled={disabled}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value={NONE}>
              {t("tools.bond.inventory.target.none")}
            </SelectItem>

            {targets.map((target) => (
              <SelectItem key={target.targetId} value={target.targetId}>
                {target.studentName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <ToolbarTooltip
          label={t("tools.bond.inventory.target.new", {
            studentName,
          })}
        >
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              disabled={busy || !canCreate}
              onClick={onCreate}
            >
              <PlusIcon />
            </Button>
          </TooltipTrigger>
        </ToolbarTooltip>

        <ToolbarTooltip
          label={t("tools.bond.inventory.target.delete", {
            studentName,
          })}
        >
          <ConfirmDialog
            title={t("tools.bond.dialogs.deleteTarget.title")}
            description={t("tools.bond.dialogs.deleteTarget.description")}
            confirmVariant="destructive"
            onConfirm={onDelete}
          >
            <TooltipTrigger asChild>
              <Button
                variant="destructive"
                disabled={busy || !selectedTargetId}
              >
                <XIcon />
              </Button>
            </TooltipTrigger>
          </ConfirmDialog>
        </ToolbarTooltip>
      </div>
    </div>
  );
}
