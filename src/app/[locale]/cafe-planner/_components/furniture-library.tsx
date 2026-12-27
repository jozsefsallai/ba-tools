"use client";

import { useTranslations } from "next-intl";
import {
  type RefObject,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { PieceGrid } from "@/app/[locale]/cafe-planner/_components/piece-grid";
import { PieceTile } from "@/app/[locale]/cafe-planner/_components/piece-tile";
import {
  useCafeData,
  useCafeName,
} from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import { usePieceSearch } from "@/app/[locale]/cafe-planner/_lib/use-piece-search";
import { SearchBar } from "@/components/common/list-controls";
import { MultiSelectFilter } from "@/components/common/multi-select-filter";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  isRoomKind,
  type PlacedPiece,
  type Spot,
} from "@/lib/cafe-planner/layout";
import type { CafeScene } from "@/lib/cafe-planner/scene";
import type { CafePiece } from "@/lib/game-data/contract";

const DRAG_THRESHOLD = 6;

const CATEGORIES = [
  "Chair",
  "Table",
  "Bed",
  "Closet",
  "HomeAppliance",
  "Prop",
  "FurnitureEtc",
  "Trophy",
  "FloorDecoration",
  "WallDecoration",
] as const;

type Category = (typeof CATEGORIES)[number];

type FurnitureLibraryProps = {
  sceneRef: RefObject<CafeScene | null>;
  placed: PlacedPiece[];
  globalOnly: boolean;
  onGlobalOnlyChange: (globalOnly: boolean) => void;
  onPlace: (piece: CafePiece, spot?: Spot) => void;
};

type LibraryDrag = {
  piece: CafePiece;
  x: number;
  y: number;
  moving: boolean;
};

export function FurnitureLibrary({
  sceneRef,
  placed,
  globalOnly,
  onGlobalOnlyChange,
  onPlace,
}: FurnitureLibraryProps) {
  const t = useTranslations();

  const { catalog } = useCafeData();

  const cafeName = useCafeName();

  const [query, setQuery] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [setIds, setSetIds] = useState<number[]>([]);
  const [withStudents, setWithStudents] = useState(false);

  const drag = useRef<LibraryDrag | null>(null);
  const draggedAt = useRef(0);
  const place = useRef(onPlace);

  place.current = onPlace;

  const pieces = useMemo(
    () =>
      catalog.pieces.filter(
        (piece) =>
          !isRoomKind(piece.kind) &&
          (!globalOnly || piece.isReleasedGlobal) &&
          (!withStudents || piece.characterIds.length > 0) &&
          (categories.length === 0 ||
            categories.includes(piece.category as Category)) &&
          (setIds.length === 0 ||
            (piece.setId !== null && setIds.includes(piece.setId))),
      ),
    [
      catalog,
      globalOnly,
      withStudents,
      categories,
      setIds,
    ],
  );

  const found = usePieceSearch(pieces, useDeferredValue(query));

  const counts = useMemo(() => {
    const result = new Map<number, number>();

    for (const { pieceId } of placed) {
      result.set(pieceId, (result.get(pieceId) ?? 0) + 1);
    }

    return result;
  }, [
    placed,
  ]);

  function clearFilters() {
    setQuery("");
    setCategories([]);
    setSetIds([]);
    setWithStudents(false);
    onGlobalOnlyChange(false);
  }

  useEffect(() => {
    function onMove(event: PointerEvent) {
      const current = drag.current;

      if (!current) {
        return;
      }

      const travelled = Math.hypot(
        event.clientX - current.x,
        event.clientY - current.y,
      );

      if (!current.moving && travelled < DRAG_THRESHOLD) {
        return;
      }

      current.moving = true;

      sceneRef.current?.previewNew(current.piece, event.clientX, event.clientY);
    }

    function onEnd(event: PointerEvent) {
      const current = drag.current;

      drag.current = null;

      if (!current?.moving) {
        return;
      }

      // The click that follows isn't one
      draggedAt.current = event.timeStamp;

      const spot = sceneRef.current?.dropNew();

      if (spot && event.type === "pointerup") {
        place.current(current.piece, spot);
      }
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);

    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
    };
  }, [
    sceneRef,
  ]);

  return (
    <>
      <div className="flex flex-col gap-2 p-3 pb-2">
        <SearchBar
          value={query}
          onChange={setQuery}
          placeholder={t("tools.cafePlanner.library.search")}
        />

        <div className="flex flex-col gap-2 short:-mx-3 short:flex-row short:items-center short:gap-3 short:overflow-x-auto short:px-3 short:py-1">
          <div className="flex flex-wrap gap-2 short:shrink-0 short:flex-nowrap">
            <MultiSelectFilter
              label={t("tools.cafePlanner.library.type")}
              options={CATEGORIES.map((category) => ({
                value: category,
                label: t(`tools.cafePlanner.categories.${category}`),
              }))}
              selected={categories}
              onChange={setCategories}
            />

            <MultiSelectFilter
              label={t("tools.cafePlanner.library.set")}
              options={catalog.sets.map((set) => ({
                value: set.id,
                label: cafeName(set),
              }))}
              selected={setIds}
              onChange={setSetIds}
            />
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-2 short:shrink-0 short:flex-nowrap">
            <Label className="font-normal">
              <Switch
                checked={withStudents}
                onCheckedChange={setWithStudents}
              />
              {t("tools.cafePlanner.library.withStudents")}
            </Label>

            <Label className="font-normal">
              <Switch
                checked={globalOnly}
                onCheckedChange={onGlobalOnlyChange}
              />
              {t("tools.cafePlanner.library.globalOnly")}
            </Label>
          </div>
        </div>
      </div>

      {found.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
          <p className="text-sm text-muted-foreground">
            {t("tools.cafePlanner.library.empty")}
          </p>

          <Button size="sm" variant="outline" onClick={clearFilters}>
            {t("tools.cafePlanner.library.clear")}
          </Button>
        </div>
      ) : (
        <PieceGrid pieces={found}>
          {(piece) => (
            <PieceTile
              piece={piece}
              count={counts.get(piece.id)}
              onSelect={() => {
                if (performance.now() - draggedAt.current > 100) {
                  onPlace(piece);
                }
              }}
              onPointerDown={(event) => {
                // Swiping scrolls the list on touch screens
                if (event.pointerType === "mouse" && event.button === 0) {
                  drag.current = {
                    piece,
                    x: event.clientX,
                    y: event.clientY,
                    moving: false,
                  };
                }
              }}
            />
          )}
        </PieceGrid>
      )}
    </>
  );
}
