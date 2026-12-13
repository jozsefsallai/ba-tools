"use client";

import { DndContext, type DragEndEvent } from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronDownIcon, GripVerticalIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import type { EditableConfig } from "@/app/[locale]/formation-display/_components/formation-preview";
import { Button } from "@/components/ui/button";
import { useSortableSensors } from "@/hooks/use-sortable-sensors";
import type { FormationEditorRow } from "@/lib/formation-display-utils";
import {
  type FormationType,
  resolveStarterOrders,
  starterMaxFor,
  starterThresholdFor,
} from "@/lib/formation-type";
import type { Student } from "@/lib/types";
import { buildStudentIconUrl } from "@/lib/url";
import { cn } from "@/lib/utils";

type StarterOrderPanelProps = {
  row?: Pick<FormationEditorRow, "strikers" | "specials">;
  formationType: FormationType;
  onUpdateItem: EditableConfig["onWantsToUpdate"];
  defaultCollapsed?: boolean;
};

type SortableStarterEntryProps = {
  id: string;
  children: React.ReactNode;
};

type StarterEntryContentProps = {
  student: Student;
  order: number;
  pastThreshold: boolean;
  onRemove: () => void;
};

function SortableStarterEntry({ id, children }: SortableStarterEntryProps) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({
      id,
    });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
      }}
      className="flex items-center gap-2 rounded-md border px-2 py-1.5 bg-background"
    >
      <button
        type="button"
        className="text-muted-foreground hover:text-foreground"
        aria-label="Drag starter skill order"
        {...attributes}
        {...listeners}
      >
        <GripVerticalIcon className="size-4" />
      </button>

      {children}
    </div>
  );
}

function StarterEntryContent({
  student,
  order,
  pastThreshold,
  onRemove,
}: StarterEntryContentProps) {
  return (
    <>
      <img
        src={buildStudentIconUrl(student)}
        alt={student.name}
        className="size-8 rounded-md"
      />

      <div className="flex-1 truncate text-sm">{student.name}</div>

      <div
        className={cn(
          "text-xs font-bold rounded px-2 py-0.5",
          pastThreshold ? "bg-[#5fa3ff] text-black" : "bg-[#ffff4d] text-black",
        )}
      >
        #{order}
      </div>

      <Button variant="ghost" size="icon" onClick={onRemove} className="size-7">
        <XIcon className="size-4" />
      </Button>
    </>
  );
}

export function StarterOrderPanel({
  row,
  formationType,
  onUpdateItem,
  defaultCollapsed = false,
}: StarterOrderPanelProps) {
  const t = useTranslations();

  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  const starterThreshold = starterThresholdFor(formationType);
  const starterMax = starterMaxFor(formationType);

  const rowItems = useMemo(
    () => [
      ...(row?.strikers ?? []),
      ...(row?.specials ?? []),
    ],
    [
      row,
    ],
  );

  const resolvedOrders = useMemo(
    () => resolveStarterOrders(rowItems),
    [
      rowItems,
    ],
  );

  const starterEntries = useMemo(
    () =>
      rowItems
        .filter((item) => item.student && item.starter)
        .sort(
          (a, b) =>
            (resolvedOrders.get(a.id) ?? Number.POSITIVE_INFINITY) -
            (resolvedOrders.get(b.id) ?? Number.POSITIVE_INFINITY),
        ),
    [
      rowItems,
      resolvedOrders,
    ],
  );

  const sensors = useSortableSensors();

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) {
      return;
    }

    const currentIndex = starterEntries.findIndex(
      (item) => item.id === active.id,
    );

    const nextIndex = starterEntries.findIndex((item) => item.id === over.id);

    if (currentIndex < 0 || nextIndex < 0) {
      return;
    }

    const moved = arrayMove(starterEntries, currentIndex, nextIndex);

    moved.forEach((item, index) => {
      onUpdateItem(item.id, {
        starterOrder: index + 1,
      });
    });
  }

  return (
    <div className="mx-auto w-full max-w-2xl rounded-md border p-3 flex flex-col gap-3">
      <button
        type="button"
        className="flex w-full cursor-pointer items-center gap-2 text-left"
        aria-expanded={!collapsed}
        onClick={() => setCollapsed((prev) => !prev)}
      >
        <span className="font-medium">
          {t("tools.formationDisplay.starterOrder.title")}
        </span>

        {collapsed && (
          <span className="flex min-w-0 items-center gap-1 overflow-hidden">
            {starterEntries.map(
              (item) =>
                item.student && (
                  <img
                    key={item.id}
                    src={buildStudentIconUrl(item.student)}
                    alt={item.student.name}
                    className="size-6 shrink-0 rounded-md"
                  />
                ),
            )}
          </span>
        )}

        <span className="ml-auto shrink-0 text-sm text-muted-foreground">
          {t("tools.formationDisplay.starterOrder.count", {
            count: starterEntries.length,
            max: starterMax,
          })}
        </span>

        <ChevronDownIcon
          className={cn(
            "size-4 shrink-0 text-muted-foreground transition-transform",
            collapsed && "-rotate-90",
          )}
        />
      </button>

      {!collapsed &&
        (starterEntries.length === 0 ? (
          <div className="text-sm text-muted-foreground">
            {t("tools.formationDisplay.starterOrder.empty")}
          </div>
        ) : (
          <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
            <SortableContext
              items={starterEntries.map((item) => item.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="flex flex-col gap-2">
                {starterEntries.map((item) => {
                  if (!item.student) {
                    return null;
                  }

                  const order = resolvedOrders.get(item.id) ?? 0;

                  return (
                    <SortableStarterEntry key={item.id} id={item.id}>
                      <StarterEntryContent
                        student={item.student}
                        order={order}
                        pastThreshold={order > starterThreshold}
                        onRemove={() =>
                          onUpdateItem(item.id, {
                            starter: false,
                            starterOrder: undefined,
                          })
                        }
                      />
                    </SortableStarterEntry>
                  );
                })}
              </div>
            </SortableContext>
          </DndContext>
        ))}
    </div>
  );
}
