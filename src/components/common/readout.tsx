import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type ReadoutItem = {
  label: ReactNode;
  value: ReactNode;
  detail?: ReactNode;
};

type ReadoutProps = {
  items: ReadoutItem[];
  className?: string;
};

/** Labelled values, one per row, with the value on the right. */
export function Readout({ items, className }: ReadoutProps) {
  return (
    <dl className={cn("text-sm", className)}>
      {items.map((item, index) => (
        <div
          key={index}
          className="flex break-inside-avoid items-baseline justify-between gap-4 border-b py-1.5"
        >
          <dt className="text-muted-foreground">{item.label}</dt>

          <dd className="text-right font-medium tabular-nums">
            {item.detail !== undefined && (
              <span className="mr-2 text-xs font-normal text-muted-foreground">
                {item.detail}
              </span>
            )}

            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
