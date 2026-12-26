"use client";

import { closestCenter, DndContext, type DragEndEvent } from "@dnd-kit/core";
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  GripVerticalIcon,
  MoreHorizontalIcon,
  PlusIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AccountDialog } from "@/app/[locale]/cafe-visit-tracker/_components/account-dialog";
import { useCycleFormatter } from "@/app/[locale]/cafe-visit-tracker/_components/shared";
import { EmptyState } from "@/components/common/empty-state";
import { MessageBox } from "@/components/common/message-box";
import { LegacyNotice } from "@/components/game-accounts/legacy-notice";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Toggle } from "@/components/ui/toggle";
import { useSortableSensors } from "@/hooks/use-sortable-sensors";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/analytics/posthog.client";
import { GAME_SERVER_NAMES } from "@/lib/types";
import { cn } from "@/lib/utils";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

type Account = FunctionReturnType<typeof api.cafeVisits.getOwnAccounts>[number];

type AccountGridProps = {
  accounts: Account[];
  archived: boolean;
  onDragEnd: (event: DragEndEvent) => void;
  onArchiveChange: AccountCardProps["onArchiveChange"];
};

type AccountCardProps = {
  account: Account;
  archived: boolean;
  onArchiveChange: (accountId: Id<"cafeAccount">, archived: boolean) => void;
};

function sortByIds<T extends Pick<Account, "_id">>(
  accounts: T[],
  accountIds: Id<"cafeAccount">[],
) {
  const order = new Map(
    accountIds.map((id, index) => [
      id,
      index,
    ]),
  );

  return [
    ...accounts,
  ].sort((a, b) => {
    const aOrder = order.get(a._id);
    const bOrder = order.get(b._id);

    if (aOrder === undefined || bOrder === undefined) {
      return 0;
    }

    return aOrder - bOrder;
  });
}

export function CafeAccounts() {
  const t = useTranslations();

  const accounts = useQuery(api.cafeVisits.getOwnAccounts, {});

  const reorderAccounts = useMutation(
    api.cafeVisits.reorderAccounts,
  ).withOptimisticUpdate((store, { accountIds }) => {
    const current = store.getQuery(api.cafeVisits.getOwnAccounts, {});

    if (!current) {
      return;
    }

    store.setQuery(
      api.cafeVisits.getOwnAccounts,
      {},
      sortByIds(current, accountIds),
    );
  });

  const updateAccount = useMutation(
    api.cafeVisits.updateAccount,
  ).withOptimisticUpdate((store, { accountId, archived }) => {
    const current = store.getQuery(api.cafeVisits.getOwnAccounts, {});

    if (!current) {
      return;
    }

    store.setQuery(
      api.cafeVisits.getOwnAccounts,
      {},
      current.map((account) =>
        account._id === accountId
          ? {
              ...account,
              archived,
            }
          : account,
      ),
    );
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  const activeAccounts = useMemo(
    () => accounts?.filter((account) => !account.archived) ?? [],
    [
      accounts,
    ],
  );

  const archivedAccounts = useMemo(
    () => accounts?.filter((account) => account.archived) ?? [],
    [
      accounts,
    ],
  );

  async function handleArchiveChange(
    accountId: Id<"cafeAccount">,
    archived: boolean,
  ) {
    try {
      await updateAccount({
        accountId,
        archived,
      });

      track("cafe_account_archived", {
        archived,
      });

      toast.success(
        t(
          archived
            ? "tools.cafeVisitTracker.accounts.archivedSuccess"
            : "tools.cafeVisitTracker.accounts.unarchivedSuccess",
        ),
      );
    } catch (error) {
      console.error(error);

      toast.error(
        t(
          archived
            ? "tools.cafeVisitTracker.accounts.archiveFailed"
            : "tools.cafeVisitTracker.accounts.unarchiveFailed",
        ),
      );
    }
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) {
      return;
    }

    const oldIndex = activeAccounts.findIndex(
      (account) => account._id === active.id,
    );

    const newIndex = activeAccounts.findIndex(
      (account) => account._id === over.id,
    );

    if (oldIndex === -1 || newIndex === -1) {
      return;
    }

    const reordered = arrayMove(activeAccounts, oldIndex, newIndex);

    void reorderAccounts({
      accountIds: reordered.map((account) => account._id),
    }).catch((error) => {
      console.error(error);
      toast.error(t("tools.cafeVisitTracker.accounts.reorderFailed"));
    });
  }

  const visibleAccounts = showArchived ? archivedAccounts : activeAccounts;

  const newAccountButton = (
    <Button onClick={() => setDialogOpen(true)}>
      <PlusIcon />
      {t("tools.cafeVisitTracker.newAccount")}
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4 max-sm:flex-col">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-bold">
            {t("tools.cafeVisitTracker.title")}
          </h1>

          <p className="text-muted-foreground">
            {t("tools.cafeVisitTracker.description")}
          </p>
        </div>

        {accounts && accounts.length > 0 && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Toggle
              onPressedChange={setShowArchived}
              pressed={showArchived}
              variant="outline"
            >
              <ArchiveIcon />

              {t("tools.cafeVisitTracker.accounts.archived", {
                count: archivedAccounts.length,
              })}
            </Toggle>

            {newAccountButton}
          </div>
        )}
      </div>

      {accounts === undefined && <MessageBox>{t("common.loading")}</MessageBox>}

      {accounts?.length === 0 && (
        <EmptyState
          title={t("tools.cafeVisitTracker.noAccounts")}
          description={t("tools.cafeVisitTracker.noAccountsHint")}
          action={newAccountButton}
        />
      )}

      <LegacyNotice table="cafeAccount" records={accounts} />

      {accounts && accounts.length > 0 && (
        <AccountGrid
          accounts={visibleAccounts}
          archived={showArchived}
          onDragEnd={handleDragEnd}
          onArchiveChange={handleArchiveChange}
        />
      )}

      <AccountDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}

function AccountGrid({
  accounts,
  archived,
  onDragEnd,
  onArchiveChange,
}: AccountGridProps) {
  const t = useTranslations();

  const sensors = useSortableSensors();

  if (accounts.length === 0) {
    return (
      <MessageBox>
        {t(
          archived
            ? "tools.cafeVisitTracker.accounts.archivedEmpty"
            : "tools.cafeVisitTracker.accounts.activeEmpty",
        )}
      </MessageBox>
    );
  }

  return (
    <DndContext
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      sensors={sensors}
    >
      <SortableContext
        items={archived ? [] : accounts.map((account) => account._id)}
        strategy={rectSortingStrategy}
      >
        <div className="grid gap-4 md:grid-cols-2">
          {accounts.map((account) => (
            <AccountCard
              key={account._id}
              account={account}
              archived={archived}
              onArchiveChange={onArchiveChange}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

function AccountCard({ account, archived, onArchiveChange }: AccountCardProps) {
  const t = useTranslations();

  const formatCycle = useCycleFormatter();

  const sortable = useSortable({
    id: account._id,
    disabled: archived,
  });

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(sortable.transform),
    transition: sortable.transition,
  };

  return (
    // Autocapture would send the account's name with a click
    <div
      ref={sortable.setNodeRef}
      style={style}
      className={cn(
        "ph-no-capture relative rounded-md border bg-background",
        sortable.isDragging && "z-10 shadow-lg ring-2 ring-ring/40",
        archived && "bg-muted/30",
      )}
    >
      <Link
        href={`/cafe-visit-tracker/${account._id}`}
        className="flex h-full flex-col gap-5 rounded-md p-4 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <div
          className={cn(
            "flex items-baseline justify-between gap-3 pr-9",
            !archived && "pl-8",
          )}
        >
          <h2 className="truncate text-lg font-semibold">{account.name}</h2>

          <span className="shrink-0 text-sm text-muted-foreground">
            {GAME_SERVER_NAMES[account.gameServer]}
          </span>
        </div>

        <div className="text-sm text-muted-foreground">
          {t("tools.cafeVisitTracker.accounts.summary", {
            cycles: account.trackedCycles,
            visits: account.visitCount,
          })}
        </div>

        {account.lastCycleStart !== null && (
          <div className="text-sm text-muted-foreground">
            {t("tools.cafeVisitTracker.accounts.lastCycle", {
              cycle: formatCycle(account.lastCycleStart),
            })}
          </div>
        )}
      </Link>

      {!archived && (
        <Button
          aria-label={t("tools.cafeVisitTracker.accounts.reorder", {
            name: account.name,
          })}
          className="absolute top-3 left-2 cursor-grab touch-manipulation text-muted-foreground hover:text-foreground active:cursor-grabbing"
          size="icon-sm"
          type="button"
          variant="ghost"
          {...sortable.attributes}
          {...sortable.listeners}
        >
          <GripVerticalIcon />
        </Button>
      )}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label={t("tools.cafeVisitTracker.accounts.actions", {
              name: account.name,
            })}
            className="absolute top-3 right-2"
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <MoreHorizontalIcon />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onSelect={() => onArchiveChange(account._id, !archived)}
          >
            {archived ? <ArchiveRestoreIcon /> : <ArchiveIcon />}

            {t(
              archived
                ? "tools.cafeVisitTracker.accounts.unarchive"
                : "tools.cafeVisitTracker.accounts.archive",
            )}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
