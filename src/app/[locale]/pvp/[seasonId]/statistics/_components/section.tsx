import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type StatisticsSectionProps = {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
};

export function StatisticsSection({
  title,
  description,
  action,
  className,
  children,
}: StatisticsSectionProps) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-4", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 lg:flex-nowrap">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>

          {description && (
            <p className="max-w-prose text-sm text-muted-foreground">
              {description}
            </p>
          )}
        </div>

        {action && <div className="lg:shrink-0">{action}</div>}
      </div>

      {children}
    </section>
  );
}
