"use client";

import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type Modifier,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { getEventCoordinates } from "@dnd-kit/utilities";
import { useMutation } from "convex/react";
import { LoaderCircleIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { ConnectAccount } from "@/app/[locale]/user/game-accounts/_components/connect-account";
import {
  ConnectRecord,
  DraggedRecord,
} from "@/app/[locale]/user/game-accounts/_components/connect-record";
import { ConnectionLines } from "@/app/[locale]/user/game-accounts/_components/connection-lines";
import { StepHeading } from "@/app/[locale]/user/game-accounts/_components/migration-steps";
import { MoveMenu } from "@/app/[locale]/user/game-accounts/_components/move-menu";
import { NewAccountForRecord } from "@/app/[locale]/user/game-accounts/_components/new-account-for-record";
import { BottomBar } from "@/components/common/bottom-bar";
import { NewGameAccountDialog } from "@/components/game-accounts/game-account-dialogs";
import { Button } from "@/components/ui/button";
import { useCreateGameAccount } from "@/hooks/use-create-game-account";
import { useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics/posthog.client";
import { revalidateRosterPublicCache } from "@/lib/cache";
import { getErrorMessage } from "@/lib/convex-error";
import {
  type Connections,
  connect,
  connectBlocker,
  connectedGroups,
} from "@/lib/game-accounts/connections";
import {
  type AccountGroup,
  changesServer,
  type GameAccountFields,
  type GameAccountOverview,
  groupFields,
  needsFriendCode,
  type RecordSummary,
  toLinks,
} from "@/lib/game-accounts/groups";
import { cn } from "@/lib/utils";
import { api } from "~convex/api";
import type { Id } from "~convex/dataModel";

const MANAGE_HREF = "/user/game-accounts";

const NEW_ACCOUNT_ID = "new-account";

// The default of 20% scrolls accounts away that are already in view
const AUTO_SCROLL = {
  threshold: {
    x: 0,
    y: 0.08,
  },
};

const OVERLAY_OFFSET = 10;

type ConnectStepProps = {
  overview: GameAccountOverview;
  connections: Connections;
  connectedByHand: boolean;
  saving: boolean;
  focusHeading: boolean;
  onChange: (changes: Connections) => void;
  onSavingChange: (saving: boolean) => void;
  onBack: () => void;
};

type NewAccountTargetProps = {
  dragging: boolean;
  onClick: () => void;
};

type SummaryProps = {
  recordCount: number;
  accountCount: number;
  leftCount: number;
  mismatchCount: number;
  incomplete: AccountGroup | undefined;
};

const besidePointer: Modifier = ({
  activatorEvent,
  activeNodeRect,
  transform,
}) => {
  const pointer = activatorEvent && getEventCoordinates(activatorEvent);

  if (!pointer || !activeNodeRect) {
    return transform;
  }

  return {
    ...transform,
    x: transform.x + pointer.x - activeNodeRect.left + OVERLAY_OFFSET,
    y: transform.y + pointer.y - activeNodeRect.top + OVERLAY_OFFSET,
  };
};

/**
 * The records of the same account together, in the order of the accounts, so
 * few lines cross. It's only used when the board opens: records that moved
 * with every connection would be hard to follow.
 */
function initialOrder(groups: AccountGroup[], records: RecordSummary[]) {
  const connected = groups.flatMap(({ added }) => added.map(({ id }) => id));

  return [
    ...new Set<string>([
      ...connected,
      ...records.map(({ id }) => id),
    ]),
  ];
}

function NewAccountTarget({ dragging, onClick }: NewAccountTargetProps) {
  const t = useTranslations();

  const { setNodeRef, isOver } = useDroppable({
    id: NEW_ACCOUNT_ID,
  });

  return (
    <Button
      ref={setNodeRef}
      type="button"
      variant="outline"
      className={cn(
        "h-14 border-dashed",
        dragging && "border-primary/60 bg-primary/10",
        isOver && "border-solid border-primary ring-1 ring-primary",
      )}
      onClick={onClick}
    >
      <PlusIcon />
      {t("common.gameAccounts.new")}
    </Button>
  );
}

function Summary({
  recordCount,
  accountCount,
  leftCount,
  mismatchCount,
  incomplete,
}: SummaryProps) {
  const t = useTranslations();

  if (recordCount === 0) {
    return t("common.gameAccounts.migrate.summaryNone");
  }

  if (incomplete) {
    return t("common.gameAccounts.migrate.summaryFriendCode", {
      name: incomplete.name,
    });
  }

  return (
    <>
      {t("common.gameAccounts.migrate.summary", {
        records: recordCount,
        accounts: accountCount,
      })}

      {mismatchCount > 0 && (
        <span className="text-amber-700 dark:text-amber-400">
          {" "}
          {t("common.gameAccounts.migrate.summaryServers", {
            count: mismatchCount,
          })}
        </span>
      )}

      {leftCount > 0 && (
        <span className="text-muted-foreground">
          {" "}
          {t("common.gameAccounts.migrate.summaryLeft", {
            count: leftCount,
          })}
        </span>
      )}
    </>
  );
}

export function ConnectStep({
  overview,
  connections,
  connectedByHand,
  saving,
  focusHeading,
  onChange,
  onSavingChange,
  onBack,
}: ConnectStepProps) {
  const t = useTranslations();

  const router = useRouter();

  const linkRecords = useMutation(api.gameAccounts.linkRecords);

  const createAccount = useCreateGameAccount();

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: 6,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 200,
        tolerance: 5,
      },
    }),
  );

  const groups = connectedGroups(overview, connections);

  const [order] = useState(() => initialOrder(groups, overview.legacyRecords));

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  const [creating, setCreating] = useState(false);
  const [recordForNew, setRecordForNew] = useState<RecordSummary | null>(null);

  const boardRef = useRef<HTMLDivElement>(null);

  // One that's added in another tab goes last
  const records = overview.legacyRecords.toSorted(
    (a, b) =>
      (order.indexOf(a.id) + 1 || Number.POSITIVE_INFINITY) -
      (order.indexOf(b.id) + 1 || Number.POSITIVE_INFINITY),
  );

  const changed = groups.filter(({ added }) => added.length > 0);
  const incomplete = changed.find(needsFriendCode);
  const connectedIds = changed.flatMap(({ added }) =>
    added.map(({ id }) => id),
  );
  const mismatchedIds = changed.flatMap((group) =>
    group.added
      .filter((record) => changesServer(record, group))
      .map(({ id }) => id),
  );
  const leftCount = records.length - connectedIds.length;

  const dragged = records.find(({ id }) => id === draggedId) ?? null;

  // Unsaved connections can be replaced, so they don't block anything
  const targets = groups.map((group) => ({
    ...group,
    added: [],
  }));

  function connectTo(record: RecordSummary, accountId: Id<"gameAccount">) {
    onChange(connect(record, accountId, groups));
  }

  function disconnect(record: RecordSummary) {
    onChange({
      [record.id]: null,
    });
  }

  function handleDragEnd({ over }: DragEndEvent) {
    setDraggedId(null);

    if (!dragged || !over) {
      return;
    }

    if (over.id === NEW_ACCOUNT_ID) {
      setRecordForNew(dragged);

      return;
    }

    const group = groups.find(({ key }) => key === over.id);

    if (group?.id && connectBlocker(dragged, group) === null) {
      connectTo(dragged, group.id);
    }
  }

  async function handleCreateFor(fields: GameAccountFields) {
    if (!recordForNew) {
      return false;
    }

    const accountId = await createAccount(fields);

    if (accountId) {
      connectTo(recordForNew, accountId);
    }

    return accountId !== null;
  }

  async function refreshRosters() {
    for (const group of changed) {
      const { gameServer, friendCode } = groupFields(group);
      const roster = group.added.find((record) => record.table === "roster");

      if (friendCode && roster) {
        await revalidateRosterPublicCache(gameServer, friendCode, roster);
      }
    }
  }

  async function handleConfirm() {
    onSavingChange(true);

    try {
      await linkRecords({
        links: toLinks(groups),
      });

      track("game_accounts_migrated", {
        account_count: changed.length,
        record_count: connectedIds.length,
        unsorted_count: leftCount,
        connected_by_hand: connectedByHand,
      });

      await refreshRosters();

      toast.success(t("common.gameAccounts.migrate.success"));
      router.push(MANAGE_HREF);
    } catch (error) {
      console.error(error);
      onSavingChange(false);

      toast.error(t("common.gameAccounts.migrate.failed"), {
        description: getErrorMessage(error),
      });
    }
  }

  function connectMenu(record: RecordSummary) {
    const current = changed.find(({ added }) => added.includes(record));
    const text =
      current?.name ?? t("common.gameAccounts.migrate.connect.button");

    return (
      <MoveMenu
        record={record}
        groups={targets}
        currentKey={current?.key}
        text={text}
        label={t("common.gameAccounts.migrate.connect.menu", {
          kind: t(`common.gameAccounts.records.${record.table}`),
          name: record.name?.trim() || t("common.gameAccounts.records.unnamed"),
          current: text,
        })}
        onMove={({ id }) => id && connectTo(record, id)}
        onMoveToNew={() => setRecordForNew(record)}
        onLeave={() => disconnect(record)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <StepHeading
        title={t("common.gameAccounts.migrate.steps.connect")}
        description={t("common.gameAccounts.migrate.connect.description")}
        note={t("common.gameAccounts.migrate.connect.note")}
        focusOnMount={focusHeading}
      />

      <DndContext
        sensors={sensors}
        autoScroll={AUTO_SCROLL}
        collisionDetection={pointerWithin}
        onDragStart={({ active }) => setDraggedId(String(active.id))}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setDraggedId(null)}
      >
        <div className="@container" inert={saving}>
          <div
            ref={boardRef}
            className="relative grid grid-cols-1 gap-x-[clamp(5rem,14cqw,11rem)] gap-y-8 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] @2xl:items-start"
          >
            <section
              aria-labelledby="connect-records"
              className="flex flex-col gap-3"
            >
              <h3 id="connect-records" className="font-semibold">
                {t("common.gameAccounts.migrate.connect.records")}
              </h3>

              <ul className="flex flex-col gap-2">
                {records.map((record) => (
                  <ConnectRecord
                    key={record.id}
                    record={record}
                    connected={connectedIds.includes(record.id)}
                    mismatched={mismatchedIds.includes(record.id)}
                    menu={connectMenu(record)}
                    onActiveChange={(active) =>
                      setActiveId(
                        active && connectedIds.includes(record.id)
                          ? record.id
                          : null,
                      )
                    }
                  />
                ))}
              </ul>
            </section>

            <section
              aria-labelledby="connect-accounts"
              className="flex flex-col gap-3"
            >
              <h3 id="connect-accounts" className="font-semibold">
                {t("common.gameAccounts.migrate.connect.accounts")}
              </h3>

              <ul className="flex flex-col gap-4">
                {groups.map(
                  (group) =>
                    group.id && (
                      <ConnectAccount
                        key={group.key}
                        accountId={group.id}
                        group={group}
                        dragged={dragged}
                        onActiveChange={setActiveId}
                        onDisconnect={disconnect}
                      />
                    ),
                )}
              </ul>

              <NewAccountTarget
                dragging={dragged !== null}
                onClick={() => setCreating(true)}
              />
            </section>

            <ConnectionLines
              boardRef={boardRef}
              recordIds={connectedIds.filter((id) => id !== draggedId)}
              mismatchedIds={mismatchedIds}
              activeId={activeId}
              dragging={dragged !== null}
            />
          </div>
        </div>

        {createPortal(
          <DragOverlay
            dropAnimation={null}
            modifiers={[
              besidePointer,
            ]}
            className="pointer-events-none"
          >
            {dragged && <DraggedRecord record={dragged} />}
          </DragOverlay>,
          document.body,
        )}
      </DndContext>

      <BottomBar
        actions={
          <>
            <Button variant="outline" disabled={saving} onClick={onBack}>
              {t("common.gameAccounts.migrate.connect.back")}
            </Button>

            <Button
              disabled={
                saving || connectedIds.length === 0 || incomplete !== undefined
              }
              onClick={handleConfirm}
            >
              {saving && (
                <LoaderCircleIcon className="animate-spin motion-reduce:animate-none" />
              )}

              {t("common.gameAccounts.migrate.connect.confirm", {
                count: connectedIds.length,
              })}
            </Button>
          </>
        }
      >
        <Summary
          recordCount={connectedIds.length}
          accountCount={changed.length}
          leftCount={leftCount}
          mismatchCount={mismatchedIds.length}
          incomplete={incomplete}
        />
      </BottomBar>

      <NewGameAccountDialog open={creating} onOpenChange={setCreating} />

      <NewAccountForRecord
        record={recordForNew}
        submitLabel={t("common.create")}
        onOpenChange={() => setRecordForNew(null)}
        onSubmit={handleCreateFor}
      />
    </div>
  );
}
