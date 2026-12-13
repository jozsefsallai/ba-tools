import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { buildStudentIconUrlFromId } from "@/lib/url";
import { cn } from "@/lib/utils";

const CHIP_CLASS_NAME =
  "inline-flex items-center gap-1 rounded-full bg-muted py-0.5 pr-2 pl-0.5";

type StudentChipProps = {
  studentId: string;
  children: ReactNode;
  /** Makes the chip a link. */
  href?: string;
  className?: string;
};

/** A student's round icon and name, inline with text. */
export function StudentChip({
  studentId,
  children,
  href,
  className,
}: StudentChipProps) {
  const content = (
    <>
      <img
        alt=""
        className="my-0 size-5 rounded-full object-cover"
        loading="lazy"
        src={buildStudentIconUrlFromId(studentId)}
      />

      {children}
    </>
  );

  if (href) {
    return (
      <Link
        className={cn(
          CHIP_CLASS_NAME,
          "font-medium text-foreground no-underline transition-colors hover:bg-accent",
          className,
        )}
        href={href}
      >
        {content}
      </Link>
    );
  }

  return <span className={cn(CHIP_CLASS_NAME, className)}>{content}</span>;
}
