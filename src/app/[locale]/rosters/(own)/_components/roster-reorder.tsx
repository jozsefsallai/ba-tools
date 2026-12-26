"use client";

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  DragOverlay,
} from "@dnd-kit/core";
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { memo, useState } from "react";
import {
  type RosterItem,
  studentShortName,
} from "@/app/[locale]/rosters/(own)/_lib/roster-items";
import { StudentIconTile } from "@/components/common/student-icon-tile";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSortableSensors } from "@/hooks/use-sortable-sensors";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { preventTouchContextMenu, TOUCH_DRAG_CLASS } from "@/lib/dnd-mobile";
import { cn } from "@/lib/utils";

const SORT_KEYS = [
  "name",
  "relationshipRank",
  "level",
] as const;

const DROP_ANIMATION = {
  duration: 150,
};

const TILE_CLASS =
  "flex flex-col items-center gap-1.5 rounded-lg px-1 pt-2 pb-1.5";

type SortKey = (typeof SORT_KEYS)[number];

type RosterReorderProps = {
  items: RosterItem[];
  onReorder: (items: RosterItem[]) => void;
  onDone: () => void;
};

function compareItems(a: RosterItem, b: RosterItem, key: SortKey) {
  return key === "name"
    ? a.student.name.localeCompare(b.student.name)
    : b[key] - a[key];
}

function StudentFace({ student }: { student: LayoutStudent }) {
  return (
    <>
      <StudentIconTile student={student} className="size-14 rounded-md" />

      <span className="line-clamp-2 w-full text-center text-xs leading-tight text-balance wrap-anywhere">
        {studentShortName(student)}
      </span>
    </>
  );
}

const SortableStudent = memo(function SortableStudent({
  student,
}: {
  student: LayoutStudent;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: student.id,
  });

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: dnd-kit's spread `attributes` give this sortable role="button" and tabIndex at runtime
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
      }}
      className={cn(
        TILE_CLASS,
        "hover:bg-accent/60 focus-visible:ring-ring cursor-grab touch-manipulation focus-visible:ring-2 focus-visible:outline-none",
        TOUCH_DRAG_CLASS,
        isDragging && "opacity-25",
      )}
      {...attributes}
      {...listeners}
      onContextMenu={preventTouchContextMenu}
    >
      <StudentFace student={student} />
    </div>
  );
});

export function RosterReorder({
  items,
  onReorder,
  onDone,
}: RosterReorderProps) {
  const t = useTranslations();

  const sensors = useSortableSensors();

  const [original] = useState(items);
  const [dragged, setDragged] = useState<string | null>(null);

  const draggedItem = items.find(({ student }) => student.id === dragged);

  function handleDragEnd({ active, over }: DragEndEvent) {
    setDragged(null);

    if (!over || active.id === over.id) {
      return;
    }

    const ids = items.map(({ student }) => student.id);

    onReorder(
      arrayMove(
        items,
        ids.indexOf(active.id as string),
        ids.indexOf(over.id as string),
      ),
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto max-w-prose text-sm">
          {t("tools.roster.editor.reorderStudents.description")}
        </p>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline">
              {t("tools.roster.editor.reorderStudents.sortBy")}
              <ChevronDownIcon />
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end">
            {SORT_KEYS.map((key) => (
              <DropdownMenuItem
                key={key}
                onClick={() =>
                  onReorder(items.toSorted((a, b) => compareItems(a, b, key)))
                }
              >
                {t(`tools.roster.editor.reorderStudents.sortOptions.${key}`)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          variant="outline"
          onClick={() => {
            onReorder(original);
            onDone();
          }}
        >
          {t("common.cancel")}
        </Button>

        <Button onClick={onDone}>
          <CheckIcon />
          {t("tools.roster.editor.reorderStudents.done")}
        </Button>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={({ active }) => setDragged(active.id as string)}
        onDragCancel={() => setDragged(null)}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={items.map(({ student }) => student.id)}
          strategy={rectSortingStrategy}
        >
          <div className="grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-1">
            {items.map(({ student }) => (
              <SortableStudent key={student.id} student={student} />
            ))}
          </div>
        </SortableContext>

        <DragOverlay dropAnimation={DROP_ANIMATION}>
          {draggedItem && (
            <div
              className={cn(
                TILE_CLASS,
                "bg-accent ring-primary cursor-grabbing shadow-lg ring-2",
              )}
            >
              <StudentFace student={draggedItem.student} />
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
