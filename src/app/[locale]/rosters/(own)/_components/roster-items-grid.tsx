"use client";

import { closestCenter, DndContext, type DragEndEvent } from "@dnd-kit/core";
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { type CSSProperties, memo, useCallback, useMemo } from "react";
import { WindowVirtualizer } from "virtua";
import {
  type RosterItem,
  RosterItemEditor,
  type RosterItemEditorProps,
} from "@/app/[locale]/rosters/(own)/_components/roster-item-editor";
import { useGridColumnCount } from "@/hooks/use-grid-column-count";
import { useSortableSensors } from "@/hooks/use-sortable-sensors";
import type { GameServer } from "@/lib/types";

export type RosterItemsGridProps = {
  items: RosterItem[];
  gameServer: GameServer;
  updateRosterItem: RosterItemEditorProps["updateRosterItem"];
  onRemove: RosterItemEditorProps["onRemove"];
  onReorder: (items: RosterItem[]) => void;
  reorderEnabled?: boolean;
};

type SortableRosterItemProps = Pick<
  RosterItemEditorProps,
  "rosterItem" | "gameServer" | "updateRosterItem" | "onRemove"
>;

type RosterItemRowProps = Omit<SortableRosterItemProps, "rosterItem"> & {
  row: RosterItem[];
  reorderEnabled: boolean;
};

function reorderRosterItems(
  items: RosterItem[],
  activeId: string,
  overId: string,
): RosterItem[] {
  const oldIndex = items.findIndex((item) => item.student.id === activeId);
  const newIndex = items.findIndex((item) => item.student.id === overId);

  if (oldIndex === -1 || newIndex === -1) {
    return items;
  }

  return arrayMove(items, oldIndex, newIndex);
}

function chunkItems<T>(items: T[], size: number): T[][] {
  const rows: T[][] = [];

  for (let index = 0; index < items.length; index += size) {
    rows.push(items.slice(index, index + size));
  }

  return rows;
}

const SortableRosterItem = memo(function SortableRosterItem({
  rosterItem,
  gameServer,
  updateRosterItem,
  onRemove,
}: SortableRosterItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: rosterItem.student.id,
    animateLayoutChanges: () => false,
  });

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 1 : undefined,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <RosterItemEditor
        gameServer={gameServer}
        rosterItem={rosterItem}
        updateRosterItem={updateRosterItem}
        onRemove={onRemove}
        dragHandleProps={listeners}
      />
    </div>
  );
});

const RosterItemRow = memo(function RosterItemRow({
  row,
  gameServer,
  updateRosterItem,
  onRemove,
  reorderEnabled,
}: RosterItemRowProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pb-4">
      {row.map((rosterItem) =>
        reorderEnabled ? (
          <SortableRosterItem
            key={rosterItem.student.id}
            rosterItem={rosterItem}
            gameServer={gameServer}
            updateRosterItem={updateRosterItem}
            onRemove={onRemove}
          />
        ) : (
          <RosterItemEditor
            key={rosterItem.student.id}
            gameServer={gameServer}
            rosterItem={rosterItem}
            updateRosterItem={updateRosterItem}
            onRemove={onRemove}
          />
        ),
      )}
    </div>
  );
});

export const RosterItemsGrid = memo(function RosterItemsGrid({
  items,
  gameServer,
  updateRosterItem,
  onRemove,
  onReorder,
  reorderEnabled = true,
}: RosterItemsGridProps) {
  const columnCount = useGridColumnCount();

  const sensors = useSortableSensors();

  const handleDragEnd = useCallback(
    ({ active, over }: DragEndEvent) => {
      if (!over || active.id === over.id) {
        return;
      }

      onReorder(
        reorderRosterItems(items, active.id as string, over.id as string),
      );
    },
    [
      items,
      onReorder,
    ],
  );

  const sortableIds = useMemo(
    () => items.map((item) => item.student.id),
    [
      items,
    ],
  );

  const itemRows = useMemo(
    () => chunkItems(items, columnCount),
    [
      items,
      columnCount,
    ],
  );

  const grid = (
    <WindowVirtualizer>
      {itemRows.map((row) => (
        <RosterItemRow
          key={row.map((item) => item.student.id).join("-")}
          row={row}
          gameServer={gameServer}
          updateRosterItem={updateRosterItem}
          onRemove={onRemove}
          reorderEnabled={reorderEnabled}
        />
      ))}
    </WindowVirtualizer>
  );

  if (!reorderEnabled) {
    return grid;
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={sortableIds} strategy={rectSortingStrategy}>
        {grid}
      </SortableContext>
    </DndContext>
  );
});
