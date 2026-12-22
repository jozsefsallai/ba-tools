"use client";

import { PlusIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { StudentIconTile } from "@/components/common/student-icon-tile";
import { StudentPicker } from "@/components/common/student-picker";
import { useStudents } from "@/hooks/use-students";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { VARIANT_RE } from "@/lib/student-utils";
import { cn } from "@/lib/utils";

type StudentSlotProps = {
  studentId: string | null;
  students: LayoutStudent[];
  label: string;
  disabled?: boolean;
  onSelect: (studentId: string) => void;
  onClear: () => void;
};

function nameLines(name: string) {
  const variant = name.match(VARIANT_RE)?.at(-1);

  return {
    base: name.replace(VARIANT_RE, "").trim(),
    variant: variant?.slice(1, -1).trim() ?? null,
  };
}

export function StudentSlot({
  studentId,
  students,
  label,
  disabled,
  onSelect,
  onClear,
}: StudentSlotProps) {
  const t = useTranslations();

  const { studentMap } = useStudents();

  const student = studentId ? studentMap[studentId] : undefined;
  const lines = student ? nameLines(student.name) : null;

  return (
    <div className="relative flex w-full min-w-0 max-w-18 flex-col items-center gap-1">
      <StudentPicker
        students={students}
        onStudentSelected={(selected) => onSelect(selected.id)}
        placeholder={t("tools.cafeVisitTracker.searchStudent")}
      >
        <button
          type="button"
          disabled={disabled}
          aria-label={student ? student.name : label}
          className={cn(
            "flex aspect-square w-11/12 max-w-14 items-center justify-center rounded-sm transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
            !student &&
              "skew-x-[-11deg] border border-dashed text-muted-foreground hover:bg-accent",
          )}
        >
          {student ? (
            <StudentIconTile
              student={student}
              alt={student.name}
              className="size-full"
            />
          ) : (
            <PlusIcon className="size-5 skew-x-[11deg]" />
          )}
        </button>
      </StudentPicker>

      <span
        title={student?.name ?? label}
        className="flex h-8 w-full flex-col text-center text-xs leading-4 text-muted-foreground"
      >
        {lines ? (
          <>
            <span className="truncate">{lines.base}</span>

            {lines.variant && (
              <span className="truncate text-[0.6875rem] opacity-80">
                {lines.variant}
              </span>
            )}
          </>
        ) : (
          <span className="line-clamp-2">{label}</span>
        )}
      </span>

      {student && !disabled && (
        <button
          type="button"
          onClick={onClear}
          aria-label={t("tools.cafeVisitTracker.removeStudent", {
            name: student.name,
          })}
          className="absolute -top-1.5 -right-0.5 rounded-full border bg-background p-0.5 text-muted-foreground hover:text-foreground"
        >
          <XIcon className="size-3" />
        </button>
      )}
    </div>
  );
}
