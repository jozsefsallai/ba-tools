import { ATTACK_TYPE_COLORS } from "@/lib/type-colors";
import type { Student } from "@/lib/types";
import { buildStudentIconUrl } from "@/lib/url";
import { cn } from "@/lib/utils";

type StudentIconTileProps = {
  student: Pick<Student, "id" | "attackType">;
  alt?: string;
  /** Sets the size, and the rounding when it isn't `rounded-sm`. */
  className?: string;
};

/** A student's icon on a skewed tile in the color of their attack type. */
export function StudentIconTile({
  student,
  alt = "",
  className,
}: StudentIconTileProps) {
  return (
    <div
      className={cn(
        "shrink-0 overflow-hidden rounded-sm border border-black skew-x-[-11deg] dark:border-white",
        ATTACK_TYPE_COLORS[student.attackType],
        className,
      )}
    >
      <img
        src={buildStudentIconUrl(student)}
        alt={alt}
        className="h-full w-full object-cover skew-x-[11deg]"
      />
    </div>
  );
}
