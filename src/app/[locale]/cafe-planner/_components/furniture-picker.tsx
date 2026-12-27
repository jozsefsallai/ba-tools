"use client";

import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PieceIcon } from "@/app/[locale]/cafe-planner/_components/piece-tile";
import {
  useCafeName,
  useCafeStudents,
} from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import { usePieceSearch } from "@/app/[locale]/cafe-planner/_lib/use-piece-search";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { CafePiece } from "@/lib/game-data/contract";

type PieceLabelProps = {
  piece: CafePiece;
};

type PieceItemsProps = {
  pieces: CafePiece[];
  search: string;
  onSelect: (piece: CafePiece) => void;
};

type FurniturePickerProps = {
  pieces: CafePiece[];
  onSelect: (piece: CafePiece) => void;
};

export function PieceLabel({ piece }: PieceLabelProps) {
  const cafeName = useCafeName();

  const studentsById = useCafeStudents();

  const studentNames = piece.characterIds.flatMap(
    (id) => studentsById.get(id)?.name ?? [],
  );

  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <PieceIcon piece={piece} className="size-10 shrink-0" />

      <div className="flex min-w-0 flex-col text-sm">
        <span className="line-clamp-2 leading-snug">{cafeName(piece)}</span>

        <span className="truncate text-xs text-muted-foreground">
          {studentNames.join(", ")}
        </span>
      </div>
    </div>
  );
}

function PieceItems({ pieces, search, onSelect }: PieceItemsProps) {
  const found = usePieceSearch(pieces, search);

  return found.map((piece) => (
    <CommandItem
      key={piece.id}
      value={String(piece.id)}
      onSelect={() => onSelect(piece)}
    >
      <PieceLabel piece={piece} />
    </CommandItem>
  ));
}

export function FurniturePicker({ pieces, onSelect }: FurniturePickerProps) {
  const t = useTranslations();

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  function changeOpen(next: boolean) {
    setOpen(next);
    setSearch("");
  }

  function select(piece: CafePiece) {
    onSelect(piece);
    changeOpen(false);
  }

  return (
    // Modal because the dialog around it keeps anything outside from scrolling
    <Popover open={open} onOpenChange={changeOpen} modal>
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline">
          <PlusIcon />
          {t("tools.cafePlanner.autoPlace.add")}
        </Button>
      </PopoverTrigger>

      <PopoverContent align="start" className="w-80 p-0">
        <Command shouldFilter={false}>
          <CommandInput
            value={search}
            onValueChange={setSearch}
            placeholder={t("tools.cafePlanner.autoPlace.search")}
          />

          <CommandList>
            <CommandEmpty>
              {t("tools.cafePlanner.autoPlace.noMatch")}
            </CommandEmpty>

            <CommandGroup>
              <PieceItems pieces={pieces} search={search} onSelect={select} />
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
