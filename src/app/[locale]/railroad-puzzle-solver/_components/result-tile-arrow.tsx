import {
  type LucideIcon,
  MoveDownLeftIcon,
  MoveDownRightIcon,
  MoveLeftIcon,
  MoveRightIcon,
  MoveUpLeftIcon,
  MoveUpRightIcon,
  Redo2Icon,
  RedoIcon,
  Undo2Icon,
  UndoIcon,
} from "lucide-react";
import type {
  Direction,
  RailType,
  Tile,
} from "@/app/[locale]/railroad-puzzle-solver/_lib/types";

const ARROWS: Record<
  RailType,
  Partial<Record<`${Direction}-${Direction}`, Arrow>>
> = {
  STRAIGHT: {
    "W-E": {
      icon: MoveRightIcon,
    },
    "E-W": {
      icon: MoveLeftIcon,
    },
    "NW-SE": {
      icon: MoveDownRightIcon,
    },
    "SE-NW": {
      icon: MoveUpLeftIcon,
    },
    "NE-SW": {
      icon: MoveDownLeftIcon,
    },
    "SW-NE": {
      icon: MoveUpRightIcon,
    },
  },
  SLIGHTLY_CURVED: {
    "W-NE": {
      icon: UndoIcon,
      className: "rotate-[130deg]",
    },
    "W-SE": {
      icon: RedoIcon,
      className: "rotate-[60deg]",
    },
    "E-NW": {
      icon: RedoIcon,
      className: "rotate-[-130deg]",
    },
    "E-SW": {
      icon: UndoIcon,
      className: "rotate-[-30deg]",
    },
    "NW-E": {
      icon: UndoIcon,
      className: "rotate-[180deg]",
    },
    "NW-SW": {
      icon: RedoIcon,
      className: "rotate-[90deg]",
    },
    "NE-W": {
      icon: RedoIcon,
      className: "rotate-[180deg]",
    },
    "NE-SE": {
      icon: UndoIcon,
      className: "rotate-[-130deg]",
    },
    "SE-W": {
      icon: UndoIcon,
      className: "rotate-[30deg]",
    },
    "SE-NE": {
      icon: RedoIcon,
      className: "rotate-[-90deg]",
    },
    "SW-E": {
      icon: RedoIcon,
      className: "rotate-[-30deg]",
    },
    "SW-NW": {
      icon: UndoIcon,
      className: "rotate-[90deg]",
    },
  },
  VERY_CURVED: {
    "W-NW": {
      icon: Undo2Icon,
      className: "rotate-[60deg]",
    },
    "W-SW": {
      icon: Redo2Icon,
      className: "rotate-[150deg]",
    },
    "E-NE": {
      icon: Redo2Icon,
      className: "rotate-[-60deg]",
    },
    "E-SE": {
      icon: Undo2Icon,
      className: "rotate-[-160deg]",
    },
    "NW-W": {
      icon: Redo2Icon,
      className: "rotate-[-140deg]",
    },
    "NW-NE": {
      icon: Undo2Icon,
      className: "rotate-[90deg]",
    },
    "NE-E": {
      icon: Undo2Icon,
      className: "rotate-[160deg]",
    },
    "NE-NW": {
      icon: Redo2Icon,
      className: "rotate-[-90deg]",
    },
    "SE-E": {
      icon: Redo2Icon,
    },
    "SE-SW": {
      icon: Undo2Icon,
      className: "rotate-[-90deg]",
    },
    "SW-W": {
      icon: Undo2Icon,
    },
    "SW-SE": {
      icon: Redo2Icon,
      className: "rotate-[90deg]",
    },
  },
};

type Arrow = {
  icon: LucideIcon;
  className?: string;
};

export type ResultTileArrowProps = {
  tile: Tile;
};

export function ResultTileArrow({ tile }: ResultTileArrowProps) {
  if (
    tile.state.type !== "RAIL_PIECE" &&
    tile.state.type !== "STATION_RAIL_PIECE"
  ) {
    return;
  }

  const { railType, entrance, exit } = tile.state;
  const arrow = ARROWS[railType][`${entrance}-${exit}`];

  if (!arrow) {
    return;
  }

  return <arrow.icon className={arrow.className} />;
}
