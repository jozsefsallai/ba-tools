"use client";

import { CopyPlusIcon, RotateCwIcon, Trash2Icon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { StudentIcons } from "@/app/[locale]/cafe-planner/_components/piece-tile";
import { useCafeName } from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import { IconAction } from "@/components/common/icon-action";
import type { CafePiece } from "@/lib/game-data/contract";

type SelectionBarProps = {
  piece: CafePiece;
  onRotate: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onClose: () => void;
};

export function SelectionBar({
  piece,
  onRotate,
  onDuplicate,
  onRemove,
  onClose,
}: SelectionBarProps) {
  const t = useTranslations();

  const cafeName = useCafeName();

  return (
    <div className="pointer-events-auto flex max-w-full items-center gap-2 rounded-lg bg-background/95 py-1 pr-1 pl-3 shadow-md">
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium">{cafeName(piece)}</span>

        <span className="truncate text-xs text-muted-foreground">
          {t("tools.cafePlanner.selection.details", {
            width: piece.width,
            depth: piece.depth,
            comfort: piece.comfort,
          })}
        </span>
      </div>

      <StudentIcons characterIds={piece.characterIds} max={5} />

      <div className="flex shrink-0 items-center">
        {piece.kind !== "wall" && (
          <IconAction
            icon={RotateCwIcon}
            label={t("tools.cafePlanner.selection.rotate")}
            shortcut="R"
            onClick={onRotate}
          />
        )}

        <IconAction
          icon={CopyPlusIcon}
          label={t("tools.cafePlanner.selection.duplicate")}
          shortcut="D"
          onClick={onDuplicate}
        />

        <IconAction
          icon={Trash2Icon}
          label={t("tools.cafePlanner.selection.remove")}
          shortcut="Del"
          onClick={onRemove}
        />

        <IconAction
          icon={XIcon}
          label={t("tools.cafePlanner.selection.close")}
          shortcut="Esc"
          onClick={onClose}
        />
      </div>
    </div>
  );
}
