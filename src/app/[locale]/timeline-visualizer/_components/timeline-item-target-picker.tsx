"use client";

import { StudentIconTile } from "@/components/common/student-icon-tile";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { cn } from "@/lib/utils";

export type TimelineItemTargetPickerProps = {
  uniqueStudents: LayoutStudent[];
  selectedIds: string[];
  onToggle: (student: LayoutStudent) => void;
};

export function TimelineItemTargetPicker({
  uniqueStudents,
  selectedIds,
  onToggle,
}: TimelineItemTargetPickerProps) {
  return (
    <div
      className="flex min-w-0 gap-1 overflow-x-auto p-1 [scrollbar-width:none]"
      onWheel={(event) => {
        event.currentTarget.scrollLeft += event.deltaY;
      }}
    >
      {uniqueStudents.map((student) => {
        const isSelected = selectedIds.includes(student.id);

        return (
          <button
            key={student.id}
            type="button"
            title={student.name}
            aria-label={student.name}
            aria-pressed={isSelected}
            className={cn(
              "shrink-0 cursor-pointer rounded-sm outline-offset-1 transition-opacity",
              isSelected
                ? "outline-2 outline-primary"
                : "opacity-50 hover:opacity-100 focus-visible:opacity-100",
            )}
            onClick={() => onToggle(student)}
          >
            <StudentIconTile student={student} className="size-7" />
          </button>
        );
      })}
    </div>
  );
}
