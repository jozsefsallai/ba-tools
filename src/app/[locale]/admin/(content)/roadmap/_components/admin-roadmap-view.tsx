"use client";

import {
  CalendarClockIcon,
  ChevronsLeftIcon,
  CopyIcon,
  DownloadIcon,
  GemIcon,
  InfinityIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ItemFormDialog,
  type ItemFormState,
} from "@/app/[locale]/admin/(content)/roadmap/_components/item-form-dialog";
import {
  PushLaterDialog,
  type PushPrompt,
} from "@/app/[locale]/admin/(content)/roadmap/_components/push-later-dialog";
import { ShiftDialog } from "@/app/[locale]/admin/(content)/roadmap/_components/shift-dialog";
import {
  createRoadmapItem,
  deleteRoadmapItem,
  fetchRoadmapItemsFrom,
  offsetRoadmapItems,
  refreshRoadmapSuggestions,
  revalidatePublicRoadmap,
  updateRoadmapItem,
} from "@/app/[locale]/admin/(content)/roadmap/_lib/api";
import {
  defaultInput,
  itemToInput,
} from "@/app/[locale]/admin/(content)/roadmap/_lib/inputs";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { RoadmapTimeZoneProvider } from "@/components/roadmap/roadmap-time-zone";
import {
  type RoadmapDragMode,
  type RoadmapItemChange,
  RoadmapTimeline,
} from "@/components/roadmap/roadmap-timeline";
import {
  RoadmapControls,
  useRoadmapControls,
  useRoadmapRangeStart,
} from "@/components/roadmap/roadmap-view";
import { useRoadmapLabels } from "@/components/roadmap/use-roadmap-labels";
import { Button } from "@/components/ui/button";
import {
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link } from "@/i18n/navigation";
import {
  EDITABLE_ROADMAP_KINDS,
  getItemSubtype,
  isEditableKind,
  isPermanent,
  PERMANENT_END_DATE,
  ROADMAP_CATEGORIES,
} from "@/lib/roadmap/constants";
import { addUTCDays, startOfUTCDay } from "@/lib/roadmap/layout";
import type { AnyRoadmapInput } from "@/lib/roadmap/schemas";
import { addCalendarDays } from "@/lib/roadmap/time-zone";
import type {
  EditableRoadmapItem,
  RoadmapCategory,
  RoadmapItem,
} from "@/lib/roadmap/types";

const LOOK_BACK_WEEKS = 4;

export type AdminRoadmapViewProps = {
  initialItems: RoadmapItem[];
  now: number;
};

type FormState = ItemFormState & {
  item?: EditableRoadmapItem;
};

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function laterItemsOfKind(items: RoadmapItem[], original: EditableRoadmapItem) {
  const originalStart = new Date(original.startDate).getTime();

  return items
    .filter(
      (item): item is EditableRoadmapItem =>
        item.kind === original.kind &&
        item.id !== original.id &&
        new Date(item.startDate).getTime() > originalStart,
    )
    .sort(
      (a, b) =>
        new Date(a.startDate).getTime() - new Date(b.startDate).getTime(),
    );
}

export function AdminRoadmapView({ initialItems, now }: AdminRoadmapViewProps) {
  const t = useTranslations();

  const labels = useRoadmapLabels();

  const [controls, updateControls] = useRoadmapControls(
    "admin-roadmap-view",
    false,
  );

  const today = useRoadmapRangeStart(now, controls.timeZone);

  const [weeksBack, setWeeksBack] = useState(0);
  const [items, setItems] = useState(initialItems);
  const [form, setForm] = useState<FormState | null>(null);
  const [pushPrompt, setPushPrompt] = useState<PushPrompt | null>(null);
  const [shiftItem, setShiftItem] = useState<EditableRoadmapItem | null>(null);

  const [deleteItem, setDeleteItem] = useState<EditableRoadmapItem | null>(
    null,
  );

  const itemsRef = useRef(items);
  itemsRef.current = items;

  const rangeStart = useMemo(
    () => addCalendarDays(today, -7 * weeksBack, controls.timeZone),
    [
      today,
      weeksBack,
      controls.timeZone,
    ],
  );

  const categories = ROADMAP_CATEGORIES.filter(
    (category) => !controls.hidden.includes(category),
  );

  function replaceItems(updated: RoadmapItem[]) {
    const map = new Map(
      updated.map((item) => [
        item.id,
        item,
      ]),
    );

    setItems((prev) => prev.map((item) => map.get(item.id) ?? item));
  }

  function promptPushLater(original: EditableRoadmapItem, offsetMs: number) {
    if (offsetMs === 0) {
      return;
    }

    const categoryItems = laterItemsOfKind(itemsRef.current, original);

    if (categoryItems.length === 0) {
      return;
    }

    const subtype = getItemSubtype(original);

    const subtypeItems = subtype
      ? categoryItems.filter((item) => getItemSubtype(item) === subtype)
      : [];

    setPushPrompt({
      item: original,
      offsetMs,
      categoryItems,
      subtype:
        subtypeItems.length > 0 && subtypeItems.length < categoryItems.length
          ? {
              label: labels.subtitle(original) ?? subtype ?? "",
              items: subtypeItems,
            }
          : null,
    });
  }

  async function handlePushConfirm(targets: EditableRoadmapItem[]) {
    if (!pushPrompt || targets.length === 0) {
      return;
    }

    try {
      const result = await offsetRoadmapItems(
        pushPrompt.item.kind,
        targets.map((item) => item.id),
        pushPrompt.offsetMs,
      );

      replaceItems(result.items);

      toast.success(
        t("tools.admin.roadmap.toasts.offsetSuccess", {
          count: result.updatedCount,
        }),
      );
    } catch (error) {
      toast.error(
        t("tools.admin.roadmap.toasts.offsetFail", {
          error: errorMessage(error),
        }),
      );
    }
  }

  async function saveItem(
    item: EditableRoadmapItem,
    input: Partial<AnyRoadmapInput>,
    offsetMs: number,
  ): Promise<boolean> {
    replaceItems([
      {
        ...item,
        ...input,
      } as RoadmapItem,
    ]);

    try {
      const saved = await updateRoadmapItem(item.kind, item.id, input);

      replaceItems([
        saved,
      ]);

      toast.success(t("tools.admin.roadmap.toasts.saveSuccess"));
    } catch (error) {
      replaceItems([
        item,
      ]);

      toast.error(
        t("tools.admin.roadmap.toasts.saveFail", {
          error: errorMessage(error),
        }),
      );

      return false;
    }

    promptPushLater(item, offsetMs);

    return true;
  }

  function handleTimelineChange(
    item: EditableRoadmapItem,
    change: RoadmapItemChange,
    mode: RoadmapDragMode,
  ) {
    const offsetMs =
      mode === "end"
        ? new Date(change.endDate).getTime() - new Date(item.endDate).getTime()
        : new Date(change.startDate).getTime() -
          new Date(item.startDate).getTime();

    void saveItem(item, change, offsetMs);
  }

  function handleShift(item: EditableRoadmapItem, days: number) {
    const startDate = addUTCDays(item.startDate, days).toISOString();

    const endDate = isPermanent(item.startDate, item.endDate)
      ? item.endDate
      : addUTCDays(item.endDate, days).toISOString();

    void saveItem(
      item,
      {
        startDate,
        endDate,
      },
      new Date(startDate).getTime() - new Date(item.startDate).getTime(),
    );
  }

  async function handleFormSubmit(input: AnyRoadmapInput) {
    if (!form) {
      return false;
    }

    if (form.mode === "edit" && form.item) {
      const original = form.item;

      const startOffset =
        new Date(input.startDate).getTime() -
        new Date(original.startDate).getTime();

      const endOffset = isPermanent(input.startDate, input.endDate)
        ? 0
        : new Date(input.endDate).getTime() -
          new Date(original.endDate).getTime();

      return saveItem(original, input, startOffset || endOffset);
    }

    try {
      const created = await createRoadmapItem(form.kind, input);

      setItems((prev) => [
        ...prev,
        created,
      ]);

      toast.success(t("tools.admin.roadmap.toasts.createSuccess"));

      return true;
    } catch (error) {
      toast.error(
        t("tools.admin.roadmap.toasts.createFail", {
          error: errorMessage(error),
        }),
      );

      return false;
    }
  }

  async function handleRevalidate() {
    try {
      await revalidatePublicRoadmap();
      toast.success(t("tools.admin.roadmap.toasts.revalidateSuccess"));
    } catch (error) {
      toast.error(
        t("tools.admin.roadmap.toasts.revalidateFail", {
          error: errorMessage(error),
        }),
      );
    }
  }

  async function showFrom(weeks: number) {
    try {
      const loaded = await fetchRoadmapItemsFrom(
        addCalendarDays(today, -7 * weeks, controls.timeZone),
      );

      setItems(loaded);
      setWeeksBack(weeks);
    } catch (error) {
      toast.error(
        t("tools.admin.roadmap.toasts.loadFail", {
          error: errorMessage(error),
        }),
      );
    }
  }

  async function handleRefreshSuggestions() {
    try {
      await refreshRoadmapSuggestions();
      toast.success(t("tools.admin.roadmap.toasts.refreshSuggestionsSuccess"));
    } catch (error) {
      toast.error(
        t("tools.admin.roadmap.toasts.refreshSuggestionsFail", {
          error: errorMessage(error),
        }),
      );
    }
  }

  async function handleDelete() {
    if (!deleteItem) {
      return;
    }

    try {
      await deleteRoadmapItem(deleteItem.kind, deleteItem.id);
      setItems((prev) => prev.filter((item) => item.id !== deleteItem.id));
      toast.success(t("tools.admin.roadmap.toasts.deleteSuccess"));
    } catch (error) {
      toast.error(
        t("tools.admin.roadmap.toasts.deleteFail", {
          error: errorMessage(error),
        }),
      );
    }
  }

  function openCreate(kind: RoadmapCategory, date: Date) {
    if (!isEditableKind(kind)) {
      return;
    }

    setForm({
      mode: "create",
      kind,
      input: defaultInput(kind, date),
      suggest: true,
    });
  }

  function openEdit(item: EditableRoadmapItem) {
    setForm({
      mode: "edit",
      kind: item.kind,
      input: itemToInput(item),
      item,
      eventStudentName:
        item.kind === "event" ? (item.eventStudent?.name ?? null) : null,
    });
  }

  function openDuplicate(item: EditableRoadmapItem) {
    setForm({
      mode: "create",
      kind: item.kind,
      input: itemToInput(item),
    });
  }

  const manageBannersItem = (
    <ContextMenuItem asChild>
      <Link href="/admin/banners">
        <GemIcon />
        {t("tools.admin.roadmap.manageBanners")}
      </Link>
    </ContextMenuItem>
  );

  function renderItemMenu(item: RoadmapItem) {
    if (item.kind === "banner") {
      return (
        <>
          <ContextMenuLabel className="text-xs text-muted-foreground font-normal">
            {t("tools.admin.roadmap.bannersReadOnly")}
          </ContextMenuLabel>

          {manageBannersItem}
        </>
      );
    }

    if (!isEditableKind(item.kind)) {
      return null;
    }

    const editable = item as EditableRoadmapItem;

    return (
      <>
        <ContextMenuLabel className="truncate">
          {labels.fullTitle(item)}
        </ContextMenuLabel>

        <ContextMenuSeparator />

        <ContextMenuItem onSelect={() => openEdit(editable)}>
          <PencilIcon />
          {t("tools.admin.roadmap.edit")}
        </ContextMenuItem>

        <ContextMenuItem onSelect={() => openDuplicate(editable)}>
          <CopyIcon />
          {t("tools.admin.roadmap.duplicate")}
        </ContextMenuItem>

        <ContextMenuItem onSelect={() => setShiftItem(editable)}>
          <CalendarClockIcon />
          {t("tools.admin.roadmap.shift")}
        </ContextMenuItem>

        {!isPermanent(item.startDate, item.endDate) && (
          <ContextMenuItem
            onSelect={() =>
              void saveItem(
                editable,
                {
                  endDate: PERMANENT_END_DATE,
                },
                0,
              )
            }
          >
            <InfinityIcon />
            {t("tools.admin.roadmap.makePermanent")}
          </ContextMenuItem>
        )}

        <ContextMenuSeparator />

        <ContextMenuItem
          variant="destructive"
          onSelect={() => setDeleteItem(editable)}
        >
          <Trash2Icon />
          {t("tools.admin.roadmap.delete")}
        </ContextMenuItem>
      </>
    );
  }

  function renderEmptyMenu(category: RoadmapCategory, date: Date) {
    if (category === "banner") {
      return manageBannersItem;
    }

    if (!isEditableKind(category)) {
      return null;
    }

    return (
      <>
        <ContextMenuLabel className="text-xs text-muted-foreground font-normal">
          {labels.formatDate(date)}
        </ContextMenuLabel>

        <ContextMenuItem onSelect={() => openCreate(category, date)}>
          <PlusIcon />

          {t("tools.admin.roadmap.addCategoryHere", {
            category: labels.category(category),
          })}
        </ContextMenuItem>
      </>
    );
  }

  return (
    <div className="flex flex-col gap-6 min-w-0">
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-bold">{t("tools.admin.roadmap.title")}</h1>

        <p className="text-muted-foreground text-sm">
          {t("tools.admin.roadmap.description")}
        </p>
      </div>

      <RoadmapTimeZoneProvider value={controls.timeZone}>
        <RoadmapControls
          state={controls}
          onChange={updateControls}
          allowText={false}
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm">
                <PlusIcon />
                {t("tools.admin.roadmap.add")}
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="start">
              {EDITABLE_ROADMAP_KINDS.map((kind) => (
                <DropdownMenuItem
                  key={kind}
                  onSelect={() => openCreate(kind, startOfUTCDay(Date.now()))}
                >
                  {t("tools.admin.roadmap.addCategory", {
                    category: labels.category(kind),
                  })}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            variant="outline"
            size="sm"
            onClick={() => showFrom(weeksBack + LOOK_BACK_WEEKS)}
          >
            <ChevronsLeftIcon />

            {t("tools.admin.roadmap.earlier", {
              weeks: LOOK_BACK_WEEKS,
            })}
          </Button>

          {weeksBack > 0 && (
            <Button variant="outline" size="sm" onClick={() => showFrom(0)}>
              {t("tools.admin.roadmap.backToToday")}
            </Button>
          )}

          <Button asChild variant="outline" size="sm">
            <Link href="/admin/banners">
              <GemIcon />
              {t("tools.admin.roadmap.manageBanners")}
            </Link>
          </Button>

          <Button variant="outline" size="sm" onClick={handleRevalidate}>
            <RefreshCwIcon />
            {t("tools.admin.roadmap.revalidate")}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleRefreshSuggestions}
          >
            <DownloadIcon />
            {t("tools.admin.roadmap.suggestions.refresh")}
          </Button>
        </RoadmapControls>

        <RoadmapTimeline
          items={items}
          rangeStart={rangeStart}
          categories={categories}
          dayWidth={controls.dayWidth}
          showEmptyCategories
          editable
          onItemChange={handleTimelineChange}
          onItemOpen={openEdit}
          renderItemMenu={renderItemMenu}
          renderEmptyMenu={renderEmptyMenu}
        />
      </RoadmapTimeZoneProvider>

      <ItemFormDialog
        state={form}
        onOpenChange={(open) => !open && setForm(null)}
        onSubmit={handleFormSubmit}
      />

      <PushLaterDialog
        prompt={pushPrompt}
        onConfirm={handlePushConfirm}
        onClose={() => setPushPrompt(null)}
      />

      <ShiftDialog
        item={shiftItem}
        onShift={handleShift}
        onClose={() => setShiftItem(null)}
      />

      <ConfirmDialog
        open={!!deleteItem}
        onOpenChange={(open) => !open && setDeleteItem(null)}
        title={t("tools.admin.roadmap.deleteDialog.title")}
        description={t("tools.admin.roadmap.deleteDialog.description", {
          name: deleteItem ? labels.fullTitle(deleteItem) : "",
        })}
        confirmText={t("tools.admin.roadmap.deleteDialog.confirm")}
        confirmVariant="destructive"
        onConfirm={handleDelete}
      />
    </div>
  );
}
