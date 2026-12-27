"use client";

import {
  CheckIcon,
  ChevronDownIcon,
  CloudCheckIcon,
  CloudUploadIcon,
  CopyIcon,
  LayoutTemplateIcon,
  type LucideIcon,
  MonitorIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  TriangleAlertIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { LocalLayout } from "@/lib/cafe-planner/merge-layouts";
import { cn } from "@/lib/utils";

const STATUS_ICONS: Record<LayoutStatus, LucideIcon> = {
  unsaved: PencilIcon,
  device: MonitorIcon,
  waiting: CloudUploadIcon,
  synced: CloudCheckIcon,
  failed: TriangleAlertIcon,
  notStored: TriangleAlertIcon,
};

type LayoutStatus =
  | "unsaved"
  | "device"
  | "waiting"
  | "synced"
  | "failed"
  | "notStored";

type SaveStateProps = {
  saved: LocalLayout | undefined;
  failed: boolean;
  storageFailed: boolean;
};

type LayoutMenuProps = {
  name: string;
  layouts: LocalLayout[];
  saved: LocalLayout | undefined;
  signedIn: boolean;
  onOpen: (id: string) => void;
  onCreate: () => void;
  onChoosePreset: () => void;
  onDuplicate: () => void;
  onRename: () => void;
  onDelete: () => void;
  onMoveToAccount: () => void;
};

function statusOf({
  saved,
  failed,
  storageFailed,
}: SaveStateProps): LayoutStatus {
  if (!saved) {
    return "unsaved";
  }

  if (storageFailed && (saved.owner === null || saved.dirty)) {
    return "notStored";
  }

  if (saved.owner === null) {
    return "device";
  }

  if (failed) {
    return "failed";
  }

  return saved.dirty ? "waiting" : "synced";
}

export function SaveState(props: SaveStateProps) {
  const t = useTranslations();

  const [online, setOnline] = useState(true);

  useEffect(() => {
    function update() {
      setOnline(navigator.onLine);
    }

    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);

    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  const status = statusOf(props);
  const Icon = STATUS_ICONS[status];

  const label =
    status === "waiting" && !online
      ? t("tools.cafePlanner.saving.offline")
      : t(`tools.cafePlanner.saving.${status}`);

  return (
    <span
      className={cn(
        "flex items-center gap-1.5 text-xs text-muted-foreground",
        (status === "failed" || status === "notStored") && "text-destructive",
      )}
      title={label}
    >
      <Icon className="size-4 shrink-0" />
      <span className="max-xl:sr-only">{label}</span>
    </span>
  );
}

export function LayoutMenu({
  name,
  layouts,
  saved,
  signedIn,
  onOpen,
  onCreate,
  onChoosePreset,
  onDuplicate,
  onRename,
  onDelete,
  onMoveToAccount,
}: LayoutMenuProps) {
  const t = useTranslations();

  const deviceOnly = layouts.filter(({ owner }) => owner === null).length;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="min-w-0 shrink px-2 text-base">
          <span className="truncate">{name}</span>
          <ChevronDownIcon />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-72">
        {layouts.length > 0 && (
          <>
            <DropdownMenuLabel>
              {t("tools.cafePlanner.layouts.heading")}
            </DropdownMenuLabel>

            <div className="max-h-64 overflow-y-auto">
              {layouts.map((layout) => (
                <DropdownMenuItem
                  key={layout.id}
                  onSelect={() => onOpen(layout.id)}
                >
                  <CheckIcon
                    className={cn(layout.id !== saved?.id && "invisible")}
                  />

                  <span className="min-w-0 flex-1 truncate">{layout.name}</span>

                  <span className="text-xs text-muted-foreground">
                    {t("tools.cafePlanner.layouts.pieces", {
                      count: layout.pieces.length,
                    })}
                  </span>
                </DropdownMenuItem>
              ))}
            </div>

            <DropdownMenuSeparator />
          </>
        )}

        <DropdownMenuItem onSelect={onCreate}>
          <PlusIcon />
          {t("tools.cafePlanner.layouts.new")}
        </DropdownMenuItem>

        <DropdownMenuItem onSelect={onChoosePreset}>
          <LayoutTemplateIcon />
          {t("tools.cafePlanner.layouts.fromPreset")}
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem onSelect={onRename}>
          <PencilIcon />
          {t("tools.cafePlanner.layouts.rename")}
        </DropdownMenuItem>

        <DropdownMenuItem onSelect={onDuplicate}>
          <CopyIcon />
          {t("tools.cafePlanner.layouts.duplicate")}
        </DropdownMenuItem>

        <DropdownMenuItem
          variant="destructive"
          disabled={!saved}
          onSelect={onDelete}
        >
          <Trash2Icon />
          {t("tools.cafePlanner.layouts.delete")}
        </DropdownMenuItem>

        {signedIn && deviceOnly > 0 && (
          <>
            <DropdownMenuSeparator />

            <DropdownMenuItem onSelect={onMoveToAccount}>
              <CloudUploadIcon />
              {t("tools.cafePlanner.layouts.moveAllToAccount", {
                count: deviceOnly,
              })}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
