import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type StaleContentProps = {
  stale: boolean;
  className?: string;
  children: ReactNode;
};

export function StaleContent({
  stale,
  className,
  children,
}: StaleContentProps) {
  return (
    <div
      aria-busy={stale}
      className={cn(
        "transition-opacity duration-200",
        stale && "opacity-50 delay-100",
        className,
      )}
    >
      {children}
    </div>
  );
}
