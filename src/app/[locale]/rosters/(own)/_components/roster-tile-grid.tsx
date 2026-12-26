"use client";

import { CircleHelpIcon } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { memo, type ReactNode } from "react";
import {
  type RosterItem,
  studentShortName,
} from "@/app/[locale]/rosters/(own)/_lib/roster-items";
import bondImage from "@/assets/images/bond.png";
import { StudentCard } from "@/components/common/student-card";
import { VirtualGrid } from "@/components/common/virtual-grid";
import { cn } from "@/lib/utils";

const MIN_TILE_WIDTH = 112;
const TILE_GAP = 4;

const NOTE_CLASS = {
  doubtful: "text-amber-700 dark:text-amber-400",
  changed: "text-sky-700 dark:text-sky-400",
} as const;

const TILE_CLASS =
  "flex w-full flex-col items-center gap-1.5 rounded-lg px-1 pt-3 pb-2 text-center";

export type RosterTileNote = {
  tone: keyof typeof NOTE_CLASS;
  text: string;
};

export type RosterTileEntry = {
  id: string;
  /** Null when the scanner didn't recognize the student */
  item: RosterItem | null;
  note?: RosterTileNote;
};

type RosterTileProps = {
  id: string;
  item: RosterItem | null;
  noteText: string | undefined;
  noteTone: RosterTileNote["tone"] | undefined;
  selected: boolean;
  showBuild: boolean;
  onSelect?: (id: string) => void;
};

type RosterTileGridProps = {
  entries: RosterTileEntry[];
  selected?: string | null;
  showBuilds: boolean;
  onSelect?: (id: string) => void;
};

function UnknownStudentCard() {
  return (
    <span className="bg-muted text-muted-foreground flex h-[90px] w-[97px] skew-x-[-11deg] items-center justify-center rounded-[11%] border border-dashed">
      <CircleHelpIcon className="size-7 skew-x-[11deg]" />
    </span>
  );
}

function BuildSummary({ item }: { item: RosterItem }) {
  const skills = [
    item.ex,
    item.basic,
    item.enhanced,
    item.sub,
  ];

  const tiers = [
    item.equipmentSlot1,
    item.equipmentSlot2,
    item.equipmentSlot3,
  ];

  return (
    <span className="text-muted-foreground flex flex-col text-xs leading-4 tabular-nums">
      <span>{skills.join(" / ")}</span>
      <span>{tiers.map((tier) => `T${tier}`).join(" ")}</span>
    </span>
  );
}

// The grid renders its tiles again with every change of a single student
const RosterTile = memo(function RosterTile({
  id,
  item,
  noteText,
  noteTone,
  selected,
  showBuild,
  onSelect,
}: RosterTileProps) {
  const t = useTranslations();

  let detail: ReactNode = null;

  if (noteText && noteTone) {
    detail = (
      <span className={cn("line-clamp-2 text-xs", NOTE_CLASS[noteTone])}>
        {noteText}
      </span>
    );
  } else if (item) {
    detail = (
      <span className="text-muted-foreground flex items-center gap-1 text-xs tabular-nums">
        <Image
          src={bondImage}
          alt={t("tools.roster.rosterItemEditor.bond")}
          className="size-3.5"
        />

        {item.relationshipRank}
      </span>
    );
  }

  const content = (
    <>
      <span aria-hidden>
        {item ? (
          <StudentCard
            student={item.student}
            level={item.level}
            starLevel={item.starLevel}
            ueLevel={item.ueLevel ?? undefined}
            borrowed={Boolean(item.featuredBorrowSlot)}
          />
        ) : (
          <UnknownStudentCard />
        )}
      </span>

      <span className="line-clamp-2 w-full text-sm leading-tight font-medium text-balance wrap-anywhere">
        {item
          ? studentShortName(item.student)
          : t("tools.roster.scan.check.unknown")}
      </span>

      {detail}
      {showBuild && item && <BuildSummary item={item} />}
    </>
  );

  if (!onSelect) {
    return <div className={TILE_CLASS}>{content}</div>;
  }

  return (
    <button
      type="button"
      data-roster-tile={id}
      aria-pressed={selected}
      onClick={() => onSelect(id)}
      className={cn(
        TILE_CLASS,
        "hover:bg-accent/60 focus-visible:ring-ring cursor-pointer scroll-mt-4 scroll-mb-24 transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
        selected && "bg-accent ring-primary hover:bg-accent ring-2 ring-inset",
      )}
    >
      {content}
    </button>
  );
});

export function RosterTileGrid({
  entries,
  selected = null,
  showBuilds,
  onSelect,
}: RosterTileGridProps) {
  return (
    <VirtualGrid
      items={entries}
      getKey={({ id }) => id}
      minItemWidth={MIN_TILE_WIDTH}
      gap={TILE_GAP}
      renderItem={({ id, item, note }) => (
        <RosterTile
          id={id}
          item={item}
          noteText={note?.text}
          noteTone={note?.tone}
          selected={id === selected}
          showBuild={showBuilds}
          onSelect={onSelect}
        />
      )}
    />
  );
}
