"use client";

import { useTranslations } from "next-intl";
import { StudentIconTile } from "@/components/common/student-icon-tile";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { cn } from "@/lib/utils";

export type TimelineQuickAddProps = {
  students: LayoutStudent[];
  onStudentClick: (student: LayoutStudent) => void;
  small?: boolean;
};

export function TimelineQuickAdd({
  students,
  onStudentClick,
  small,
}: TimelineQuickAddProps) {
  const t = useTranslations();

  if (students.length === 0) {
    return null;
  }

  return (
    <section
      className={cn(
        "flex flex-col max-w-full gap-4 rounded-md py-4 px-8 self-center",
        {
          "p-0": small,
        },
      )}
    >
      {!small && (
        <h2 className="text-lg font-semibold text-center">
          {t("tools.timeline.quickadd.title")}
        </h2>
      )}

      <div className="flex flex-wrap gap-2 items-center justify-center">
        {students.map((student) => (
          <button
            key={student.id}
            type="button"
            className="cursor-pointer"
            onClick={() => onStudentClick(student)}
          >
            <StudentIconTile
              student={student}
              alt={student.name}
              className={small ? "w-6 h-6 rounded-xs" : "w-14 h-14 rounded-md"}
            />
          </button>
        ))}
      </div>
    </section>
  );
}
