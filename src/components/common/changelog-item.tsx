import type { Change, ChangelogItemData } from "@/changelog";
import { GitHubMention } from "@/components/common/github-mention";
import { PlateLabel } from "@/components/common/plate-label";
import { cn } from "@/lib/utils";

// The contributor credit that ends a plain text entry, like "(@username).".
const CREDIT_PATTERN = /\s*\(@([a-z\d-]+)\)(\.?)$/i;

function ChangeDescription({ description }: Pick<Change, "description">) {
  if (typeof description !== "string") {
    return description;
  }

  const credit = description.match(CREDIT_PATTERN);

  if (!credit) {
    return description;
  }

  const [, username, period] = credit;

  return (
    <>
      {description.slice(0, credit.index)}
      {period} <GitHubMention username={username} />
    </>
  );
}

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

      <div className="text-muted-foreground">
        <ChangeDescription description={change.description} />
      </div>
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
