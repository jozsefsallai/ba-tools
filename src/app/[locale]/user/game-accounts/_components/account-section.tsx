"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVerticalIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { gameAccountDetail } from "@/components/game-accounts/game-account-identity";
import { GameAccountTile } from "@/components/game-accounts/game-account-tile";
import { Button } from "@/components/ui/button";
import { type AccountGroup, groupFields } from "@/lib/game-accounts/groups";
import { cn } from "@/lib/utils";

type AccountSectionProps = {
  group: AccountGroup;
  reorderable: boolean;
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
  reorderable,
  actions,
  children,
}: AccountSectionProps) {
  const t = useTranslations();

  const sortable = useSortable({
    id: group.key,
    disabled: !reorderable,
  });

  const fields = groupFields(group);
  const headingId = `game-account-${group.key}`;

  return (
    <section
      ref={sortable.setNodeRef}
      aria-labelledby={headingId}
      style={{
        transform: CSS.Translate.toString(sortable.transform),
        transition: sortable.transition,
      }}
      className={cn(
        "rounded-md border bg-background",
        sortable.isDragging && "relative z-10 shadow-lg ring-2 ring-ring/40",
      )}
    >
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
        {reorderable && (
          <Button
            aria-label={t("common.gameAccounts.card.reorder", {
              name: fields.name,
            })}
            className="-mr-3 -ml-2 cursor-grab touch-manipulation text-muted-foreground hover:text-foreground active:cursor-grabbing"
            size="icon-sm"
            type="button"
            variant="ghost"
            {...sortable.attributes}
            {...sortable.listeners}
          >
            <GripVerticalIcon />
          </Button>
        )}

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
