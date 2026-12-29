import type { ComponentProps } from "react";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { buildStudentIconUrl } from "@/lib/url";
import { cn } from "@/lib/utils";

type StudentIconProps = ComponentProps<"img"> & {
  student: LayoutStudent;
};

export function StudentIcon({
  student,
  className,
  ...props
}: StudentIconProps) {
  return (
    <img
      alt=""
      {...props}
      className={cn("rounded-full bg-muted object-cover", className)}
      draggable={false}
      src={buildStudentIconUrl(student)}
      // Student icons aren't kept for offline use
      onError={(event) => {
        event.currentTarget.hidden = true;
      }}
    />
  );
}
