"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { PieceGrid } from "@/app/[locale]/cafe-planner/_components/piece-grid";
import { PieceTile } from "@/app/[locale]/cafe-planner/_components/piece-tile";
import { useCafeData } from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import { ChoiceToggle } from "@/components/common/choice-toggle";
import type { CafeRoom, RoomKind } from "@/lib/cafe-planner/layout";

const ROOM_KINDS = [
  "wallpaper",
  "floor",
  "background",
] as const satisfies RoomKind[];

type RoomPanelProps = {
  room: CafeRoom;
  globalOnly: boolean;
  onChange: (room: Partial<CafeRoom>) => void;
};

export function RoomPanel({ room, globalOnly, onChange }: RoomPanelProps) {
  const t = useTranslations();

  const { catalog } = useCafeData();

  const [kind, setKind] = useState<RoomKind>("wallpaper");

  const pieces = useMemo(
    () =>
      catalog.pieces.filter(
        (piece) =>
          piece.kind === kind && (!globalOnly || piece.isReleasedGlobal),
      ),
    [
      catalog,
      kind,
      globalOnly,
    ],
  );

  return (
    <>
      <div className="p-3 pb-2">
        <ChoiceToggle
          label={t("tools.cafePlanner.panel.room")}
          value={kind}
          options={ROOM_KINDS.map((value) => ({
            value,
            label: t(`tools.cafePlanner.room.${value}`),
          }))}
          onChange={setKind}
        />
      </div>

      <PieceGrid key={kind} pieces={pieces}>
        {(piece) => (
          <PieceTile
            piece={piece}
            selected={room[kind] === piece.id}
            onSelect={() =>
              onChange({
                [kind]: piece.id,
              })
            }
          />
        )}
      </PieceGrid>
    </>
  );
}
