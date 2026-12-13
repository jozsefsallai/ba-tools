import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type EmptyStateProps = {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
};

type EmptyNoticeProps = {
  children: ReactNode;
  className?: string;
};

/** A page or section with nothing in it yet, and what to do about it. */
export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-md border px-4 py-12 text-center">
      <div className="text-lg font-medium">{title}</div>

      {description && (
        <p className="max-w-md text-sm text-muted-foreground">{description}</p>
      )}

      {action}
    </div>
  );
}

/** A dashed box in place of a list that has nothing to show. */
export function EmptyNotice({ children, className }: EmptyNoticeProps) {
  return (
    <div
      className={cn(
        "rounded-lg border border-dashed p-8 text-center text-muted-foreground",
        className,
      )}
    >
      {children}
    </div>
  );
}
