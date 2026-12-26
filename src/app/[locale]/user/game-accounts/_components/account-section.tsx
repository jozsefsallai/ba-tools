import type { ReactNode } from "react";
import { gameAccountDetail } from "@/components/game-accounts/game-account-identity";
import { GameAccountTile } from "@/components/game-accounts/game-account-tile";
import { type AccountGroup, groupFields } from "@/lib/game-accounts/groups";

type AccountSectionProps = {
  group: AccountGroup;
  actions?: ReactNode;
  children: ReactNode;
};

type RecordSectionProps = {
  id: string;
  title: string;
  description: string;
  action?: ReactNode;
  children: ReactNode;
};

export function AccountSection({
  group,
  actions,
  children,
}: AccountSectionProps) {
  const fields = groupFields(group);
  const headingId = `game-account-${group.key}`;

  return (
    <section aria-labelledby={headingId} className="rounded-md border">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
        <GameAccountTile account={fields} className="ml-1 size-11 rounded-md" />

        <div className="min-w-0 flex-1 basis-40">
          <h2
            id={headingId}
            className="truncate text-lg leading-tight font-semibold"
          >
            {fields.name}
          </h2>

          <p className="text-sm text-muted-foreground">
            {gameAccountDetail(fields)}
          </p>
        </div>

        {actions && (
          <div className="flex shrink-0 items-center gap-1">{actions}</div>
        )}
      </header>

      <ul className="divide-y border-t">{children}</ul>
    </section>
  );
}

export function RecordSection({
  id,
  title,
  description,
  action,
  children,
}: RecordSectionProps) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex flex-col gap-1">
          <h2 id={id} className="text-lg font-semibold">
            {title}
          </h2>

          <p className="max-w-[70ch] text-sm text-muted-foreground">
            {description}
          </p>
        </div>

        {action}
      </div>

      <ul className="divide-y rounded-md border bg-muted/30">{children}</ul>
    </section>
  );
}
