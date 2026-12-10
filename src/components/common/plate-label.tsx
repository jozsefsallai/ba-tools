import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A slanted label like the ones the game puts on its own panels (and the
 * Missions list on its mission numbers).
 */
export function PlateLabel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-block w-fit -skew-x-12 rounded-sm bg-sky-600 px-2.5 py-0.5 text-sm font-semibold text-white",
        className,
      )}
    >
      <span className="inline-block skew-x-12">{children}</span>
    </span>
  );
}
