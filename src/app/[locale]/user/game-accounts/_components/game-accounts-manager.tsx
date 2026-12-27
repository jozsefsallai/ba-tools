"use client";

import { closestCenter, DndContext, type DragEndEvent } from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useMutation } from "convex/react";
import {
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import {
  AccountSection,
  RecordSection,
} from "@/app/[locale]/user/game-accounts/_components/account-section";
import { MoveMenu } from "@/app/[locale]/user/game-accounts/_components/move-menu";
import { NewAccountForRecord } from "@/app/[locale]/user/game-accounts/_components/new-account-for-record";
import { RecordRow } from "@/app/[locale]/user/game-accounts/_components/record-row";
import { EmptyState } from "@/components/common/empty-state";
import { MessageBox } from "@/components/common/message-box";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import {
  EditGameAccountDialog,
  NewGameAccountDialog,
} from "@/components/game-accounts/game-account-dialogs";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSortableSensors } from "@/hooks/use-sortable-sensors";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/analytics/posthog.client";
import { revalidateRosterPublicCache } from "@/lib/cache";
import { useQueryWithStatus } from "@/lib/convex";
import { getErrorMessage } from "@/lib/convex-error";
import {
  type AccountGroup,
  type GameAccountFields,
  type RecordSummary,
  recordRef,
  toAccountGroups,
} from "@/lib/game-accounts/groups";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

const MIGRATE_HREF = "/user/game-accounts/migrate";

type AccountActionsProps = {
  account: GameAccountFields & {
    _id: Id<"gameAccount">;
  };
  recordCount: number;
};

function moveAction(
  current: AccountGroup | undefined,
  target: AccountGroup | null,
) {
  if (!target) {
    return "removed";
  }

  return current ? "moved" : "added";
}

async function refreshRoster(
  record: RecordSummary,
  { gameServer, friendCode }: Pick<AccountGroup, "gameServer" | "friendCode">,
) {
  if (record.table === "roster" && friendCode) {
    await revalidateRosterPublicCache(gameServer, friendCode, {
      gameServer: record.gameServer,
      friendCode: record.friendCode,
    });
  }
}

function AccountActions({ account, recordCount }: AccountActionsProps) {
  const t = useTranslations();

  const deleteAccount = useMutation(api.gameAccounts.destroy);

  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    try {
      await deleteAccount({
        id: account._id,
      });

      track("game_account_deleted", {
        record_count: recordCount,
      });

      toast.success(t("common.gameAccounts.card.deleted"));
    } catch (error) {
      console.error(error);
      toast.error(t("common.gameAccounts.card.deleteFailed"));
    }
  }

  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t("common.gameAccounts.card.editName", {
          name: account.name,
        })}
        onClick={() => setEditing(true)}
      >
        <PencilIcon />
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("common.gameAccounts.card.moreActions", {
              name: account.name,
            })}
          >
            <MoreHorizontalIcon />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end">
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => setDeleting(true)}
          >
            <Trash2Icon />
            {t("common.gameAccounts.card.delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <EditGameAccountDialog
        account={account}
        open={editing}
        onOpenChange={setEditing}
      />

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t("common.gameAccounts.card.deleteTitle", {
          name: account.name,
        })}
        description={t("common.gameAccounts.card.deleteDescription")}
        confirmText={t("common.gameAccounts.card.deleteConfirm")}
        confirmVariant="destructive"
        onConfirm={handleDelete}
      />
    </>
  );
}

export function GameAccountsManager() {
  const t = useTranslations();

  const query = useQueryWithStatus(api.gameAccounts.getOverview, {});

  const setRecordAccount = useMutation(api.gameAccounts.setRecordAccount);
  const createForRecord = useMutation(api.gameAccounts.createForRecord);

  const reorderAccounts = useMutation(
    api.gameAccounts.reorder,
  ).withOptimisticUpdate((store, { ids }) => {
    const current = store.getQuery(api.gameAccounts.getOverview, {});

    if (!current) {
      return;
    }

    store.setQuery(
      api.gameAccounts.getOverview,
      {},
      {
        ...current,
        accounts: current.accounts.toSorted(
          (a, b) => ids.indexOf(a._id) - ids.indexOf(b._id),
        ),
      },
    );
  });

  const sensors = useSortableSensors();

  const [creating, setCreating] = useState(false);

  const [recordForNew, setRecordForNew] = useState<RecordSummary | null>(null);

  if (query.status === "pending") {
    return <MessageBox>{t("common.loading")}</MessageBox>;
  }

  if (query.status === "error") {
    return (
      <MessageBox className="border-destructive bg-destructive/10 text-xl text-foreground">
        {t("common.gameAccounts.loadFailed")}
      </MessageBox>
    );
  }

  const { accounts, legacyRecords } = query.data;
  const groups = toAccountGroups(query.data);

  function moveFailed(error: unknown) {
    console.error(error);

    toast.error(t("common.gameAccounts.move.failed"), {
      description: getErrorMessage(error),
    });
  }

  async function handleMove(
    record: RecordSummary,
    current: AccountGroup | undefined,
    target: AccountGroup | null,
  ) {
    try {
      await setRecordAccount({
        record: recordRef(record),
        gameAccountId: target?.id ?? null,
      });

      if (target) {
        await refreshRoster(record, {
          gameServer: target.gameServer,
          friendCode:
            target.friendCode ??
            (record.table === "roster" ? record.friendCode : undefined),
        });
      }

      track("game_account_data_moved", {
        data: record.table,
        action: moveAction(current, target),
      });

      toast.success(
        target
          ? t("common.gameAccounts.move.moved", {
              name: target.name,
            })
          : t("common.gameAccounts.move.removed"),
      );
    } catch (error) {
      moveFailed(error);
    }
  }

  async function handleMoveToNew(fields: GameAccountFields) {
    if (!recordForNew) {
      return false;
    }

    const wasLinked = !legacyRecords.some(({ id }) => id === recordForNew.id);

    try {
      await createForRecord({
        record: recordRef(recordForNew),
        account: fields,
      });

      await refreshRoster(recordForNew, fields);

      track("game_account_saved", {
        is_new: true,
        game_server: fields.gameServer,
      });

      track("game_account_data_moved", {
        data: recordForNew.table,
        action: wasLinked ? "moved" : "added",
      });

      toast.success(
        t("common.gameAccounts.move.moved", {
          name: fields.name,
        }),
      );

      return true;
    } catch (error) {
      moveFailed(error);

      return false;
    }
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) {
      return;
    }

    const ids = accounts.map(({ _id }) => _id);
    const oldIndex = ids.indexOf(active.id as Id<"gameAccount">);
    const newIndex = ids.indexOf(over.id as Id<"gameAccount">);

    if (oldIndex === -1 || newIndex === -1) {
      return;
    }

    void reorderAccounts({
      ids: arrayMove(ids, oldIndex, newIndex),
    }).catch((error) => {
      console.error(error);
      toast.error(t("common.gameAccounts.card.reorderFailed"));
    });
  }

  function moveMenu(record: RecordSummary, group?: AccountGroup) {
    return (
      <MoveMenu
        record={record}
        groups={groups}
        currentKey={group?.key}
        onMove={(target) => void handleMove(record, group, target)}
        onMoveToNew={() => setRecordForNew(record)}
        onLeave={() => void handleMove(record, group, null)}
      />
    );
  }

  const newAccountButton = (
    <Button onClick={() => setCreating(true)}>
      <PlusIcon />
      {t("common.gameAccounts.new")}
    </Button>
  );

  const migrateButton = (
    <Button variant="outline" asChild>
      <Link href={MIGRATE_HREF}>{t("common.gameAccounts.legacy.action")}</Link>
    </Button>
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-start justify-between gap-4 max-sm:flex-col">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-bold">
            {t("common.gameAccounts.title")}
          </h1>

          <p className="max-w-[70ch] text-muted-foreground">
            {t("common.gameAccounts.description")}
          </p>
        </div>

        {accounts.length > 0 && newAccountButton}
      </div>

      {accounts.length === 0 && (
        <EmptyState
          title={t("common.gameAccounts.empty.title")}
          description={
            legacyRecords.length > 0
              ? t("common.gameAccounts.empty.legacyDescription")
              : t("common.gameAccounts.empty.description")
          }
          action={
            legacyRecords.length > 0 ? (
              <Button asChild>
                <Link href={MIGRATE_HREF}>
                  {t("common.gameAccounts.empty.add")}
                </Link>
              </Button>
            ) : (
              newAccountButton
            )
          }
        />
      )}

      {accounts.length > 0 && (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={accounts.map(({ _id }) => _id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="flex flex-col gap-4">
              {accounts.map((account, index) => {
                const group = groups[index];

                return (
                  <AccountSection
                    key={account._id}
                    group={group}
                    reorderable={accounts.length > 1}
                    actions={
                      <AccountActions
                        account={account}
                        recordCount={account.records.length}
                      />
                    }
                  >
                    {account.records.length === 0 && (
                      <li className="px-4 py-3 text-sm text-muted-foreground">
                        {t("common.gameAccounts.records.none")}
                      </li>
                    )}

                    {account.records.map((record) => (
                      <RecordRow
                        key={record.id}
                        record={record}
                        linked
                        hideName={record.table !== "pvpSeason"}
                        action={moveMenu(record, group)}
                      />
                    ))}
                  </AccountSection>
                );
              })}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {accounts.length > 0 && legacyRecords.length > 0 && (
        <RecordSection
          id="records-without-account"
          title={t("common.gameAccounts.unsorted.title")}
          description={t("common.gameAccounts.unsorted.description")}
          action={migrateButton}
        >
          {legacyRecords.map((record) => (
            <RecordRow
              key={record.id}
              record={record}
              linked
              action={moveMenu(record)}
            />
          ))}
        </RecordSection>
      )}

      <NewGameAccountDialog open={creating} onOpenChange={setCreating} />

      <NewAccountForRecord
        record={recordForNew}
        submitLabel={t("common.create")}
        onOpenChange={() => setRecordForNew(null)}
        onSubmit={handleMoveToNew}
      />
    </div>
  );
}
