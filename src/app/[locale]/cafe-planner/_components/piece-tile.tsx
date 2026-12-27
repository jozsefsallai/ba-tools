"use client";

import type { PointerEvent, SyntheticEvent } from "react";
import {
  useCafeName,
  useCafeStudents,
} from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import { cafeAssetUrl } from "@/lib/cafe-planner/assets";
import type { CafePiece } from "@/lib/game-data/contract";
import { buildStudentIconUrl } from "@/lib/url";
import { cn } from "@/lib/utils";

const MAX_STUDENT_ICONS = 3;

type PieceIconProps = {
  piece: CafePiece;
  className?: string;
};

type PieceTileProps = {
  piece: CafePiece;
  /** Whether it's the floor, wallpaper or background in use; left out for furniture. */
  selected?: boolean;
  count?: number;
  onSelect: () => void;
  onPointerDown?: (event: PointerEvent) => void;
};

type StudentIconsProps = {
  characterIds: number[];
  max?: number;
  className?: string;
};

export function PieceIcon({ piece, className }: PieceIconProps) {
  if (!piece.icon) {
    return <span className={className} />;
  }

  return (
    <img
      alt=""
      className={cn("object-contain", className)}
      crossOrigin="anonymous"
      draggable={false}
      loading="lazy"
      src={cafeAssetUrl(piece.icon, "webp")}
    />
  );
}

// Student icons aren't kept for offline use
function hideImage(event: SyntheticEvent<HTMLImageElement>) {
  event.currentTarget.hidden = true;
}

export function StudentIcons({
  characterIds,
  max = MAX_STUDENT_ICONS,
  className,
}: StudentIconsProps) {
  const studentsById = useCafeStudents();
  const students = characterIds.flatMap((id) => studentsById.get(id) ?? []);

  if (students.length === 0) {
    return null;
  }

  const shown = students.length > max ? students.slice(0, max - 1) : students;
  const hidden = students.length - shown.length;

  return (
    <span className={cn("flex items-center -space-x-1.5", className)}>
      {shown.map((student) => (
        <img
          key={student.id}
          alt={student.name}
          title={student.name}
          className="size-5 rounded-full bg-muted object-cover ring-1 ring-background"
          draggable={false}
          loading="lazy"
          src={buildStudentIconUrl(student)}
          onError={hideImage}
        />
      ))}

      {hidden > 0 && (
        <span className="z-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1 text-[0.65rem] font-semibold ring-1 ring-background">
          +{hidden}
        </span>
      )}
    </span>
  );
}

export function PieceTile({
  piece,
  selected,
  count = 0,
  onSelect,
  onPointerDown,
}: PieceTileProps) {
  const cafeName = useCafeName();
  const name = cafeName(piece);

  return (
    <button
      type="button"
      aria-pressed={selected}
      title={name}
      className={cn(
        "relative flex w-full min-w-0 flex-col gap-1 rounded-md p-1.5 text-left outline-none select-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        selected && "bg-accent ring-2 ring-primary ring-inset",
      )}
      onClick={onSelect}
      onPointerDown={onPointerDown}
    >
      <PieceIcon piece={piece} className="aspect-square w-full" />

      <span className="line-clamp-2 min-h-8 w-full text-xs">{name}</span>

      <StudentIcons
        characterIds={piece.characterIds}
        className="absolute top-1.5 right-1.5"
      />

      {count > 0 && (
        <span className="absolute top-1.5 left-1.5 rounded-sm bg-primary px-1 text-xs font-semibold text-primary-foreground tabular-nums">
          {count}
        </span>
      )}
    </button>
  );
}
