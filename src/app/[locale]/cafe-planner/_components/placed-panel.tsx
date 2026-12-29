"use client";

import { EraserIcon, Trash2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { InteractionToggle } from "@/app/[locale]/cafe-planner/_components/interaction-toggle";
import {
  PieceIcon,
  StudentIcons,
} from "@/app/[locale]/cafe-planner/_components/piece-tile";
import {
  useCafeData,
  useCafeName,
  useCafeSetNames,
  useCafeStudents,
} from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import { IconAction } from "@/components/common/icon-action";
import { Button } from "@/components/ui/button";
import { isInteractive } from "@/lib/cafe-planner/interactions";
import type { PlacedPiece } from "@/lib/cafe-planner/layout";
import type { CafePiece } from "@/lib/game-data/contract";
import { cn } from "@/lib/utils";

type PlacedPanelProps = {
  placed: PlacedPiece[];
  disabledInteractions: number[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
  onRemove: (keys: string[]) => void;
  onRemoveAll: () => void;
  onToggleInteraction: (pieceId: number) => void;
};

type PlacedGroup = {
  piece: CafePiece;
  keys: string[];
};

export function PlacedPanel({
  placed,
  disabledInteractions,
  selectedKey,
  onSelect,
  onRemove,
  onRemoveAll,
  onToggleInteraction,
}: PlacedPanelProps) {
  const t = useTranslations();

  const { index } = useCafeData();

  const cafeName = useCafeName();

  const setNames = useCafeSetNames();

  const studentsById = useCafeStudents();

  const groups = useMemo(() => {
    const byPiece = new Map<number, PlacedGroup>();

    for (const { key, pieceId } of placed) {
      const piece = index.get(pieceId);
      const group = byPiece.get(pieceId);

      if (group) {
        group.keys.push(key);
      } else if (piece) {
        byPiece.set(pieceId, {
          piece,
          keys: [
            key,
          ],
        });
      }
    }

    return [
      ...byPiece.values(),
    ];
  }, [
    placed,
    index,
  ]);

  const unknownKeys = placed
    .filter(({ pieceId }) => !index.has(pieceId))
    .map(({ key }) => key);

  const characterIds = useMemo(() => {
    const ids = groups
      .filter(({ piece }) => !disabledInteractions.includes(piece.id))
      .flatMap(({ piece }) => piece.characterIds);

    return [
      ...new Set(ids),
    ].filter((id) => studentsById.has(id));
  }, [
    groups,
    disabledInteractions,
    studentsById,
  ]);

  if (placed.length === 0) {
    return (
      <p className="px-6 py-8 text-center text-sm text-muted-foreground">
        {t("tools.cafePlanner.placed.empty")}
      </p>
    );
  }

  function selectNext(keys: string[]) {
    onSelect(keys[(keys.indexOf(selectedKey ?? "") + 1) % keys.length]);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
      {characterIds.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-medium">
            {t("tools.cafePlanner.placed.students", {
              count: characterIds.length,
            })}
          </h2>

          <StudentIcons
            characterIds={characterIds}
            max={characterIds.length}
            className="flex-wrap gap-1 space-x-0 [&_img]:size-8"
          />
        </section>
      )}

      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">
          {t("tools.cafePlanner.placed.pieces", {
            count: placed.length,
          })}
        </h2>

        <Button size="sm" variant="ghost" onClick={onRemoveAll}>
          <EraserIcon />
          {t("tools.cafePlanner.placed.clear")}
        </Button>
      </div>

      <ul className="flex flex-col">
        {groups.map(({ piece, keys }) => (
          <li
            key={piece.id}
            className={cn(
              "flex items-center gap-1 rounded-md pr-1 hover:bg-accent",
              keys.includes(selectedKey ?? "") && "bg-accent",
            )}
          >
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-2 rounded-md p-1 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => selectNext(keys)}
            >
              <PieceIcon piece={piece} className="size-9 shrink-0" />

              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate">{cafeName(piece)}</span>

                {piece.setId !== null && (
                  <span className="truncate text-xs text-muted-foreground">
                    {setNames.get(piece.setId)}
                  </span>
                )}
              </span>

              {keys.length > 1 && (
                <span className="text-muted-foreground tabular-nums">
                  ×{keys.length}
                </span>
              )}

              <StudentIcons
                characterIds={piece.characterIds}
                className={cn(
                  disabledInteractions.includes(piece.id) && "opacity-40",
                )}
              />
            </button>

            {isInteractive(piece) && (
              <InteractionToggle
                isOn={!disabledInteractions.includes(piece.id)}
                onToggle={() => onToggleInteraction(piece.id)}
              />
            )}

            <IconAction
              icon={Trash2Icon}
              label={t("tools.cafePlanner.placed.remove", {
                count: keys.length,
              })}
              onClick={() => onRemove(keys)}
            />
          </li>
        ))}

        {unknownKeys.length > 0 && (
          <li className="flex items-center gap-1 rounded-md pr-1 pl-2 text-sm text-muted-foreground">
            <span className="min-w-0 flex-1">
              {t("tools.cafePlanner.placed.unknown", {
                count: unknownKeys.length,
              })}
            </span>

            <IconAction
              icon={Trash2Icon}
              label={t("tools.cafePlanner.placed.remove", {
                count: unknownKeys.length,
              })}
              onClick={() => onRemove(unknownKeys)}
            />
          </li>
        )}
      </ul>
    </div>
  );
}
