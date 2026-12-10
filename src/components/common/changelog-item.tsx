import type { Change, ChangelogItemData } from "@/changelog";
import { PlateLabel } from "@/components/common/plate-label";
import { cn } from "@/lib/utils";

export function ChangeEntry({
  change,
  className,
}: {
  change: Change;
  className?: string;
}) {
  return (
    <li className={cn("flex flex-col gap-0.5", className)}>
      {change.scope && <span className="font-semibold">{change.scope}</span>}

      <div className="text-muted-foreground">{change.description}</div>
    </li>
  );
}

export function ChangelogGroup({
  title,
  items,
}: {
  title: string;
  items: Change[];
}) {
  if (items.length === 0) {
    return null;
  }

  return (
    <section className="flex flex-col gap-3">
      <h3 className="border-b pb-1.5 text-lg font-semibold">{title}</h3>

      <ul className="flex flex-col gap-3">
        {items.map((item, idx) => (
          <ChangeEntry key={idx} change={item} />
        ))}
      </ul>
    </section>
  );
}

export function ChangelogItem({ data }: { data: ChangelogItemData }) {
  return (
    <article className="grid grid-cols-1 gap-4 md:col-span-2 md:grid-cols-subgrid md:gap-x-6">
      <div>
        <h2 className="md:sticky md:top-4">
          <PlateLabel>{data.date}</PlateLabel>
        </h2>
      </div>

      <div className="flex min-w-0 flex-col gap-6 text-sm">
        <ChangelogGroup title="Features" items={data.features} />
        <ChangelogGroup title="Fixes" items={data.fixes} />
        <ChangelogGroup title="Changes" items={data.changes} />
      </div>
    </article>
  );
}
