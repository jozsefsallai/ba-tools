import { EmptyCard } from "@/components/common/empty-card";
import {
  StudentCard,
  type StudentCardProps,
} from "@/components/common/student-card";
import { cn } from "@/lib/utils";

type StudentCardRowProps = {
  /** One entry per slot; `undefined` shows an empty card. */
  students: (StudentCardProps["student"] | undefined)[];
  className?: string;
};

/** A team's student cards in one small, scrollable row. */
export function StudentCardRow({ students, className }: StudentCardRowProps) {
  return (
    <div
      className={cn("flex gap-4 overflow-x-auto px-3 py-1", className)}
      style={{
        zoom: 0.65,
      }}
    >
      {students.map((student, index) => (
        <div key={index} className="shrink-0">
          {student ? <StudentCard student={student} /> : <EmptyCard label="" />}
        </div>
      ))}
    </div>
  );
}
