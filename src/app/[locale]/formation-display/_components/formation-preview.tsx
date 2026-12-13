"use client";

import { DndContext, type DragEndEvent } from "@dnd-kit/core";
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { type SetStateAction, useCallback } from "react";
import { FormationItemPopover } from "@/app/[locale]/formation-display/_components/formation-item-popover";
import { EmptyCard } from "@/components/common/empty-card";
import { StudentCard } from "@/components/common/student-card";
import { Popover, PopoverAnchor } from "@/components/ui/popover";
import { useSortableSensors } from "@/hooks/use-sortable-sensors";
import {
  preventTouchContextMenu,
  TOUCH_DRAG_CLASS,
  useZoomCorrectedTransform,
} from "@/lib/dnd-mobile";
import {
  type FormationType,
  resolveStarterOrders,
  starterThresholdFor,
} from "@/lib/formation-type";
import type { StarLevel, Student, UELevel } from "@/lib/types";
import { cn } from "@/lib/utils";

export type StudentItem = {
  id: string;
  student?: Student;
  starter?: boolean;
  starterOrder?: number;
  starLevel?: StarLevel;
  ueLevel?: UELevel;
  borrowed?: boolean;
  level?: number;
};

export type EditableConfig = {
  selectedItemId: string | null;
  rowStudentIds: ReadonlySet<string>;
  onItemSelected: (itemId: string | null) => void;
  setStrikers: React.Dispatch<SetStateAction<StudentItem[]>>;
  setSpecials: React.Dispatch<SetStateAction<StudentItem[]>>;
  setTcs: React.Dispatch<SetStateAction<StudentItem[]>>;
  onWantsToRemove: (itemId: string) => void;
  onWantsToUpdate: (
    itemId: string,
    data: Partial<Omit<StudentItem, "student" | "id">>,
  ) => void;
  onWantsToSwapStudent: (itemId: string, student: Student) => void;
};

export type FormationPreviewProps = {
  strikers: StudentItem[];
  specials: StudentItem[];
  tcs?: StudentItem[];
  displayOverline?: boolean;
  noDisplayRole?: boolean;
  groupsVertical?: boolean;
  formationType?: FormationType;
  editableConfig?: EditableConfig;
};

type PreviewStudentCardProps = {
  entry: StudentItem;
  noDisplayRole?: boolean;
  starterOrder?: number;
  starterThreshold: number;
};

type SortablePreviewItemProps = {
  id: string;
  children: React.ReactNode;
  isSelected: boolean;
  onSelect: () => void;
  onOpenChange: (open: boolean) => void;
  popoverContent: React.ReactNode;
};

type SortableGroupProps = {
  items: StudentItem[];
  setItems: React.Dispatch<SetStateAction<StudentItem[]>>;
  noDisplayRole?: boolean;
  resolvedStarterOrders: Map<string, number>;
  starterThreshold: number;
  disableStarter?: boolean;
  editableConfig: EditableConfig;
};

function Overline({
  color,
  hasStarter,
}: {
  color: string;
  hasStarter: boolean;
}) {
  return (
    <div
      className={cn(
        "w-[99%] h-[6px] rounded-t-[10px] skew-x-[-11deg] ml-[12px]",
        {
          "mt-[-1px]": !hasStarter,
        },
      )}
      style={{
        backgroundColor: color,
      }}
    />
  );
}

function PreviewStudentCard({
  entry,
  noDisplayRole,
  starterOrder,
  starterThreshold,
}: PreviewStudentCardProps) {
  if (!entry.student) {
    return <EmptyCard />;
  }

  return (
    <StudentCard
      {...entry}
      noDisplayRole={noDisplayRole}
      student={entry.student}
      starterOrder={starterOrder}
      starterPastThreshold={(starterOrder ?? 0) > starterThreshold}
    />
  );
}

function SortablePreviewItem({
  id,
  children,
  isSelected,
  onSelect,
  onOpenChange,
  popoverContent,
}: SortablePreviewItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform: rawTransform,
    transition,
    isDragging,
  } = useSortable({
    id,
    animateLayoutChanges: () => false,
  });

  const transform = useZoomCorrectedTransform(rawTransform);

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 1 : undefined,
  };

  return (
    <Popover open={isSelected} onOpenChange={onOpenChange}>
      <PopoverAnchor asChild>
        {/* biome-ignore lint/a11y/noStaticElementInteractions: dnd-kit's spread `attributes` give this sortable role="button" and tabIndex at runtime */}
        <div
          ref={setNodeRef}
          data-formation-preview-anchor=""
          style={style}
          className={cn("shrink-0 cursor-pointer", TOUCH_DRAG_CLASS)}
          {...attributes}
          {...listeners}
          onContextMenu={preventTouchContextMenu}
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          onKeyUp={(e) => {
            if (e.key === "Enter") {
              e.stopPropagation();
              onSelect();
            }
          }}
        >
          {children}
        </div>
      </PopoverAnchor>

      {popoverContent}
    </Popover>
  );
}

function SortableGroup({
  items,
  setItems,
  noDisplayRole,
  resolvedStarterOrders,
  starterThreshold,
  disableStarter,
  editableConfig,
}: SortableGroupProps) {
  const sensors = useSortableSensors();

  const handleDragEnd = useCallback(
    ({ active, over }: DragEndEvent) => {
      if (!over || active.id === over.id) {
        return;
      }

      setItems((current) => {
        const oldIndex = current.findIndex((item) => item.id === active.id);
        const newIndex = current.findIndex((item) => item.id === over.id);

        return arrayMove(current, oldIndex, newIndex);
      });
    },
    [
      setItems,
    ],
  );

  const handleDragStart = useCallback(() => {
    editableConfig.onItemSelected(null);
  }, [
    editableConfig,
  ]);

  const {
    selectedItemId,
    rowStudentIds,
    onItemSelected,
    onWantsToRemove,
    onWantsToUpdate,
    onWantsToSwapStudent,
  } = editableConfig;

  return (
    <DndContext
      sensors={sensors}
      onDragEnd={handleDragEnd}
      onDragStart={handleDragStart}
    >
      <SortableContext items={items} strategy={rectSortingStrategy}>
        <div className="flex items-center gap-[2px]">
          {items.map((entry) => (
            <SortablePreviewItem
              key={entry.id}
              id={entry.id}
              isSelected={selectedItemId === entry.id}
              onSelect={() =>
                onItemSelected(selectedItemId === entry.id ? null : entry.id)
              }
              onOpenChange={(open) => {
                if (!open) {
                  onItemSelected(null);
                }
              }}
              popoverContent={
                <FormationItemPopover
                  item={entry}
                  onWantsToRemove={onWantsToRemove}
                  onWantsToUpdate={onWantsToUpdate}
                  onWantsToSwapStudent={onWantsToSwapStudent}
                  rowStudentIds={rowStudentIds}
                  disableStarter={disableStarter}
                />
              }
            >
              <PreviewStudentCard
                entry={entry}
                noDisplayRole={noDisplayRole}
                starterOrder={resolvedStarterOrders.get(entry.id)}
                starterThreshold={starterThreshold}
              />
            </SortablePreviewItem>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

export function FormationPreview({
  strikers,
  specials,
  tcs = [],
  displayOverline,
  noDisplayRole,
  groupsVertical = false,
  formationType = "normal",
  editableConfig,
}: FormationPreviewProps) {
  const showTcs = formationType === "tacticalRelay";

  if (
    strikers.length === 0 &&
    specials.length === 0 &&
    (!showTcs || tcs.length === 0) &&
    !editableConfig
  ) {
    return null;
  }

  const resolvedStarterOrders = resolveStarterOrders([
    ...strikers,
    ...specials,
  ]);

  const starterThreshold = starterThresholdFor(formationType);

  const strikersContent = (
    <div className="flex flex-col gap-1">
      {displayOverline && strikers.length > 0 && (
        <Overline
          color="#b63835"
          hasStarter={strikers.some((s) => s.starter)}
        />
      )}

      {editableConfig ? (
        <SortableGroup
          items={strikers}
          setItems={editableConfig.setStrikers}
          noDisplayRole={noDisplayRole}
          resolvedStarterOrders={resolvedStarterOrders}
          starterThreshold={starterThreshold}
          editableConfig={editableConfig}
        />
      ) : (
        <div className="flex items-center gap-[2px]">
          {strikers.map((entry) => (
            <PreviewStudentCard
              key={entry.id}
              entry={entry}
              noDisplayRole={noDisplayRole}
              starterOrder={resolvedStarterOrders.get(entry.id)}
              starterThreshold={starterThreshold}
            />
          ))}
        </div>
      )}
    </div>
  );

  const specialsContent = (
    <div className="flex flex-col gap-1">
      {displayOverline && specials.length > 0 && (
        <Overline
          color="#226fbc"
          hasStarter={specials.some((s) => s.starter)}
        />
      )}

      {editableConfig ? (
        <SortableGroup
          items={specials}
          setItems={editableConfig.setSpecials}
          noDisplayRole={noDisplayRole}
          resolvedStarterOrders={resolvedStarterOrders}
          starterThreshold={starterThreshold}
          editableConfig={editableConfig}
        />
      ) : (
        <div className="flex items-center gap-[2px]">
          {specials.map((entry) => (
            <PreviewStudentCard
              key={entry.id}
              entry={entry}
              noDisplayRole={noDisplayRole}
              starterOrder={resolvedStarterOrders.get(entry.id)}
              starterThreshold={starterThreshold}
            />
          ))}
        </div>
      )}
    </div>
  );

  const tcsContent = (
    <div className="flex flex-col gap-1">
      {displayOverline && tcs.length > 0 && (
        <Overline color="#18bd1c" hasStarter={false} />
      )}

      {editableConfig ? (
        <SortableGroup
          items={tcs}
          setItems={editableConfig.setTcs}
          noDisplayRole={noDisplayRole}
          resolvedStarterOrders={resolvedStarterOrders}
          starterThreshold={starterThreshold}
          disableStarter
          editableConfig={editableConfig}
        />
      ) : (
        <div className="flex items-center gap-[2px]">
          {tcs.map((entry) =>
            entry.student ? (
              <StudentCard
                key={entry.id}
                {...entry}
                starter={false}
                noDisplayRole={noDisplayRole}
                student={entry.student}
              />
            ) : (
              <EmptyCard key={entry.id} />
            ),
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="mx-auto flex w-fit max-w-full flex-col items-center gap-4">
      <div
        className={cn("flex w-fit max-w-full items-center gap-3 px-4", {
          "flex-col": groupsVertical,
        })}
      >
        {strikersContent}
        {specialsContent}
        {showTcs && tcs.length > 0 && tcsContent}
      </div>
    </div>
  );
}
