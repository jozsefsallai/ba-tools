"use client";

import { SignInButton } from "@clerk/nextjs";
import {
  CheckIcon,
  ChevronDownIcon,
  CloudIcon,
  CloudUploadIcon,
  EllipsisVerticalIcon,
  FolderOpenIcon,
  LoaderCircleIcon,
  MonitorSmartphoneIcon,
  PencilIcon,
  PlusIcon,
  SaveIcon,
  Trash2Icon,
} from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useState } from "react";
import { SaveNameDialog } from "@/app/[locale]/inventory-management/_components/save-name-dialog";
import { findPreset } from "@/app/[locale]/inventory-management/_lib/presets";
import {
  type InventorySave,
  isSameSave,
  type SaveLocation,
} from "@/app/[locale]/inventory-management/_lib/saves";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const LOCATION_ICONS = {
  account: CloudIcon,
  device: MonitorSmartphoneIcon,
} satisfies Record<SaveLocation, unknown>;

export type SaveStatus = "unsaved" | "changed" | "saving" | "saved";

type SaveBarProps = {
  saves: InventorySave[];
  loading: boolean;
  moving: boolean;
  activeSave: InventorySave | null;
  status: SaveStatus;
  isAuthenticated: boolean;
  newSaveLocation: SaveLocation;
  deviceSaveCount: number;
  canSaveBoard: boolean;
  onOpen: (save: InventorySave) => void;
  onSave: () => void;
  onCreate: (name: string) => Promise<boolean>;
  onRename: (save: InventorySave, name: string) => Promise<boolean>;
  onDelete: (save: InventorySave) => Promise<void>;
  onMoveToAccount: () => void;
};

type SaveRowProps = {
  save: InventorySave;
  active: boolean;
  onOpen: () => void;
  onRename: () => void;
  onDelete: () => void;
};

type SaveStatusLineProps = {
  status: SaveStatus;
  location: SaveLocation | undefined;
};

type SavesFooterProps = {
  isAuthenticated: boolean;
  deviceSaveCount: number;
  moving: boolean;
  onMoveToAccount: () => void;
};

function SaveLocationIcon({
  location,
  className,
}: {
  location: SaveLocation;
  className?: string;
}) {
  const t = useTranslations();

  const Icon = LOCATION_ICONS[location];

  return (
    <Icon
      className={cn("size-3.5 shrink-0", className)}
      aria-label={t(`tools.inventoryManagement.saves.location.${location}`)}
    />
  );
}

function SaveDetails({ save }: { save: InventorySave }) {
  const t = useTranslations();

  const format = useFormatter();

  const now = useNow({
    updateInterval: 60_000,
  });

  const preset = findPreset(save.presetId);

  const progress = preset
    ? t("tools.inventoryManagement.saves.progress", {
        preset: preset.name,
        round: save.roundIndex + 1,
      })
    : t("tools.inventoryManagement.saves.customBoard");

  return (
    <span className="flex min-w-0 flex-col text-xs text-muted-foreground">
      <span className="truncate" title={progress}>
        {progress}
      </span>

      <span>
        {t("tools.inventoryManagement.saves.updated", {
          time: format.relativeTime(save.updatedAt, now),
        })}
      </span>
    </span>
  );
}

function SaveRow({ save, active, onOpen, onRename, onDelete }: SaveRowProps) {
  const t = useTranslations();

  return (
    <li className="group flex items-center gap-1 rounded-md hover:bg-accent">
      <button
        type="button"
        className="flex min-w-0 flex-1 items-start gap-2 rounded-md px-2 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-current={active || undefined}
        onClick={onOpen}
      >
        <CheckIcon
          className={cn("mt-0.5 size-4 shrink-0", !active && "invisible")}
          aria-hidden="true"
        />

        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium">
            <span className="truncate">{save.name}</span>

            <SaveLocationIcon
              location={save.location}
              className="text-muted-foreground"
            />
          </span>

          <SaveDetails save={save} />
        </span>
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className="mr-1 shrink-0"
            aria-label={t("tools.inventoryManagement.saves.actions", {
              name: save.name,
            })}
          >
            <EllipsisVerticalIcon />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={onRename}>
            <PencilIcon />
            {t("tools.inventoryManagement.saves.rename")}
          </DropdownMenuItem>

          <DropdownMenuItem variant="destructive" onSelect={onDelete}>
            <Trash2Icon />
            {t("tools.inventoryManagement.saves.delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

function SaveStatusLine({ status, location }: SaveStatusLineProps) {
  const t = useTranslations();

  if (status === "unsaved" || !location) {
    return (
      <span className="text-sm text-muted-foreground">
        {t("tools.inventoryManagement.saves.status.unsaved")}
      </span>
    );
  }

  if (status === "changed") {
    return (
      <span className="text-sm text-muted-foreground">
        {t("tools.inventoryManagement.saves.status.changed")}
      </span>
    );
  }

  if (status === "saving") {
    return (
      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <LoaderCircleIcon className="size-3.5 animate-spin" aria-hidden />
        {t("tools.inventoryManagement.saves.status.saving")}
      </span>
    );
  }

  return (
    <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
      <SaveLocationIcon location={location} />
      {t(`tools.inventoryManagement.saves.status.${location}`)}
    </span>
  );
}

function SavesFooter({
  isAuthenticated,
  deviceSaveCount,
  moving,
  onMoveToAccount,
}: SavesFooterProps) {
  const t = useTranslations();

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col gap-2 border-t p-3">
        <p className="text-xs text-muted-foreground">
          {t("tools.inventoryManagement.saves.signInHint")}
        </p>

        <Button variant="outline" size="sm" asChild>
          <SignInButton mode="modal" oauthFlow="popup" />
        </Button>
      </div>
    );
  }

  if (deviceSaveCount === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2 border-t p-3">
      <p className="text-xs text-muted-foreground">
        {t("tools.inventoryManagement.saves.deviceSavesHint", {
          count: deviceSaveCount,
        })}
      </p>

      <Button
        variant="outline"
        size="sm"
        disabled={moving}
        onClick={onMoveToAccount}
      >
        {moving ? (
          <LoaderCircleIcon className="animate-spin" />
        ) : (
          <CloudUploadIcon />
        )}

        {t("tools.inventoryManagement.saves.moveToAccount", {
          count: deviceSaveCount,
        })}
      </Button>
    </div>
  );
}

export function SaveBar({
  saves,
  loading,
  moving,
  activeSave,
  status,
  isAuthenticated,
  newSaveLocation,
  deviceSaveCount,
  canSaveBoard,
  onOpen,
  onSave,
  onCreate,
  onRename,
  onDelete,
  onMoveToAccount,
}: SaveBarProps) {
  const t = useTranslations();

  const [menuOpen, setMenuOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<InventorySave | null>(null);
  const [deleting, setDeleting] = useState<InventorySave | null>(null);

  const triggerLabel =
    activeSave?.name ??
    t("tools.inventoryManagement.saves.title", {
      count: saves.length,
    });

  function handleOpen(save: InventorySave) {
    setMenuOpen(false);
    onOpen(save);
  }

  // Until sign-in is known, a new save could land in the wrong place.
  const canCreate = !loading && (activeSave !== null || canSaveBoard);

  function startCreating() {
    setMenuOpen(false);
    setCreating(true);
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-card px-3 py-2">
      <Popover open={menuOpen} onOpenChange={setMenuOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="max-w-64 min-w-0"
            disabled={loading && saves.length === 0}
          >
            <FolderOpenIcon />
            <span className="truncate">{triggerLabel}</span>
            <ChevronDownIcon className="opacity-50" />
          </Button>
        </PopoverTrigger>

        <PopoverContent align="start" className="w-80 p-0">
          <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
            <p className="text-sm font-semibold">
              {t("tools.inventoryManagement.saves.heading")}
            </p>

            <Button
              variant="ghost"
              size="sm"
              disabled={!canCreate}
              onClick={startCreating}
            >
              <PlusIcon />
              {t("tools.inventoryManagement.saves.new")}
            </Button>
          </div>

          {saves.length > 0 ? (
            <ul className="flex max-h-80 flex-col overflow-y-auto p-1">
              {saves.map((save) => (
                <SaveRow
                  key={`${save.location}:${save.id}`}
                  save={save}
                  active={isSameSave(activeSave, save)}
                  onOpen={() => handleOpen(save)}
                  onRename={() => setRenaming(save)}
                  onDelete={() => setDeleting(save)}
                />
              ))}
            </ul>
          ) : (
            <p className="p-4 text-sm text-muted-foreground">
              {t("tools.inventoryManagement.saves.empty")}
            </p>
          )}

          <SavesFooter
            isAuthenticated={isAuthenticated}
            deviceSaveCount={deviceSaveCount}
            moving={moving}
            onMoveToAccount={onMoveToAccount}
          />
        </PopoverContent>
      </Popover>

      <div className="min-w-0 flex-1">
        <SaveStatusLine status={status} location={activeSave?.location} />
      </div>

      {activeSave ? (
        <Button
          size="sm"
          disabled={status !== "changed"}
          title={t("tools.inventoryManagement.saves.saveShortcut")}
          onClick={onSave}
        >
          <SaveIcon />
          {t("tools.inventoryManagement.saves.save")}
        </Button>
      ) : (
        <Button
          size="sm"
          disabled={!canCreate}
          onClick={() => setCreating(true)}
        >
          <SaveIcon />
          {t("tools.inventoryManagement.saves.saveBoard")}
        </Button>
      )}

      <SaveNameDialog
        open={creating}
        title={
          activeSave
            ? t("tools.inventoryManagement.saves.newDialog.title")
            : t("tools.inventoryManagement.saves.saveDialog.title")
        }
        description={
          activeSave
            ? t("tools.inventoryManagement.saves.newDialog.description")
            : t(
                `tools.inventoryManagement.saves.saveDialog.description.${newSaveLocation}`,
              )
        }
        initialName=""
        submitLabel={t("tools.inventoryManagement.saves.saveDialog.submit")}
        onOpenChange={setCreating}
        onSubmit={onCreate}
      />

      <SaveNameDialog
        open={renaming !== null}
        title={t("tools.inventoryManagement.saves.renameDialog.title")}
        description={t(
          "tools.inventoryManagement.saves.renameDialog.description",
        )}
        initialName={renaming?.name ?? ""}
        submitLabel={t("tools.inventoryManagement.saves.renameDialog.submit")}
        onOpenChange={(open) => {
          if (!open) {
            setRenaming(null);
          }
        }}
        onSubmit={async (name) => (renaming ? onRename(renaming, name) : false)}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleting(null);
          }
        }}
        title={t("tools.inventoryManagement.saves.deleteDialog.title", {
          name: deleting?.name ?? "",
        })}
        description={t(
          `tools.inventoryManagement.saves.deleteDialog.description.${deleting?.location ?? "device"}`,
        )}
        confirmText={t("tools.inventoryManagement.saves.delete")}
        confirmVariant="destructive"
        onConfirm={async () => {
          if (deleting) {
            await onDelete(deleting);
          }
        }}
      />
    </div>
  );
}
