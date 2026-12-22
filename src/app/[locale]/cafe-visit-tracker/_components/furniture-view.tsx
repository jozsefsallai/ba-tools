"use client";

import { useMutation } from "convex/react";
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import {
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { toast } from "sonner";
import { CyclePicker } from "@/app/[locale]/cafe-visit-tracker/_components/cycle-picker";
import {
  type CafeFilter,
  CafeFilterToggle,
  matchesCafeFilter,
  useCafeAccount,
  useCafeFurniture,
  useCafeFurniturePlacements,
  VisitorIcons,
} from "@/app/[locale]/cafe-visit-tracker/_components/shared";
import { EmptyState } from "@/components/common/empty-state";
import { Field } from "@/components/common/form-fields";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  NumericInput,
  type NumericInputValue,
} from "@/components/ui/numeric-input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useStudents } from "@/hooks/use-students";
import { track } from "@/lib/analytics/posthog.client";
import {
  CAFES,
  type CafeNumber,
  MAX_FURNITURE_COUNT,
} from "@/lib/cafe-visits/cafes";
import { currentCafeCycleStart } from "@/lib/cafe-visits/cycles";
import type { InteractiveFurniture } from "@/lib/data/furniture.server";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { browserTimeZone } from "@/lib/date";
import {
  normalizeStudentSearchQuery,
  orderStudentsByFuzzyNameQuery,
  STUDENT_FUZZY_SCORE_THRESHOLD,
} from "@/lib/student-search-query";
import { commandScore } from "@/lib/text-score";
import { buildFurnitureIconUrl } from "@/lib/url";
import { cn } from "@/lib/utils";
import { api } from "~convex/api";
import type { Doc, Id } from "~convex/dataModel";

type CafeFurnitureViewProps = {
  accountId: Id<"cafeAccount">;
  furniture: InteractiveFurniture[];
};

type PlacementDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accountId: Id<"cafeAccount">;
  furniture: InteractiveFurniture[];
  placement?: Doc<"cafeFurniture">;
};

type FurniturePickerProps = {
  furniture: InteractiveFurniture[];
  value: number | null;
  onChange: (furnitureId: number) => void;
};

type PlacementRowProps = {
  placement: Doc<"cafeFurniture">;
  piece: InteractiveFurniture | undefined;
  onEdit: () => void;
};

type FurnitureLabelProps = {
  piece: InteractiveFurniture;
};

export function useFurnitureName() {
  const locale = useLocale();

  return useCallback(
    (piece: InteractiveFurniture) => {
      if (locale === "ja") {
        return piece.nameJP ?? piece.name ?? String(piece.id);
      }

      return piece.name ?? piece.nameJP ?? String(piece.id);
    },
    [
      locale,
    ],
  );
}

export function CafeFurnitureView({
  accountId,
  furniture: gameFurniture,
}: CafeFurnitureViewProps) {
  const t = useTranslations();

  const account = useCafeAccount(accountId);
  const placed = useCafeFurniturePlacements(accountId);
  const allFurniture = useCafeFurniture(gameFurniture);

  const [cafeFilter, setCafeFilter] = useState<CafeFilter>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Doc<"cafeFurniture">>();

  const gameServer = account?.gameServer;

  // The edited piece is offered even when the account's server doesn't have it,
  // which happens after its server was changed
  const furniture = useMemo(
    () =>
      allFurniture.filter(
        (piece) =>
          gameServer === "JP" ||
          piece.isReleasedGlobal ||
          piece.id === editing?.furnitureId,
      ),
    [
      allFurniture,
      gameServer,
      editing,
    ],
  );

  const furnitureById = useMemo(
    () =>
      new Map(
        allFurniture.map((piece) => [
          piece.id,
          piece,
        ]),
      ),
    [
      allFurniture,
    ],
  );

  if (!account || !placed) {
    return null;
  }

  const placements = placed.filter((placement) =>
    matchesCafeFilter(cafeFilter, placement.cafe),
  );

  function openDialog(placement?: Doc<"cafeFurniture">) {
    setEditing(placement);
    setDialogOpen(true);
  }

  const addButton = (
    <Button onClick={() => openDialog()}>
      <PlusIcon />
      {t("tools.cafeVisitTracker.furniture.add")}
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4 max-sm:flex-col">
        <p className="max-w-3xl text-muted-foreground">
          {t("tools.cafeVisitTracker.furniture.description")}
        </p>

        {placed.length > 0 && addButton}
      </div>

      {placed.length === 0 && (
        <EmptyState
          title={t("tools.cafeVisitTracker.furniture.empty")}
          description={t("tools.cafeVisitTracker.furniture.emptyHint")}
          action={addButton}
        />
      )}

      {placed.length > 0 && (
        <CafeFilterToggle value={cafeFilter} onChange={setCafeFilter} />
      )}

      {placed.length > 0 && placements.length === 0 && (
        <p className="text-muted-foreground">
          {t("tools.cafeVisitTracker.furniture.noneInCafe")}
        </p>
      )}

      {placements.length > 0 && (
        <div className="flex flex-col">
          {placements.map((placement) => {
            const piece = furnitureById.get(placement.furnitureId);

            return (
              <PlacementRow
                key={placement._id}
                placement={placement}
                piece={piece}
                onEdit={() => openDialog(placement)}
              />
            );
          })}
        </div>
      )}

      <PlacementDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        accountId={accountId}
        furniture={furniture}
        placement={editing}
      />
    </div>
  );
}

function PlacementRow({ placement, piece, onEdit }: PlacementRowProps) {
  const t = useTranslations();

  const format = useFormatter();

  const { studentMap } = useStudents();
  const furnitureName = useFurnitureName();

  const studentIds = piece?.studentIds ?? [];
  const studentNames = studentIds.flatMap((id) => studentMap[id]?.name ?? []);

  function formatCycleStart(cycleStart: number) {
    return format.dateTime(cycleStart, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: browserTimeZone(),
    });
  }

  return (
    <div className="flex items-start gap-4 border-b py-4 md:grid md:grid-cols-[auto_minmax(0,1fr)_auto_14rem_auto] md:items-center md:gap-x-6 md:py-3">
      <div className="size-16 shrink-0 rounded-md bg-muted/50 p-1.5 md:size-14 md:p-1">
        {piece && (
          <img
            src={buildFurnitureIconUrl(piece.iconName)}
            alt=""
            loading="lazy"
            className="size-full object-contain"
          />
        )}
      </div>

      {/* On phones the name and details stack next to the icon */}
      <div className="flex min-w-0 flex-1 flex-col gap-1 md:contents">
        <span
          className={cn(
            "min-w-0 leading-5",
            piece ? "font-medium" : "text-muted-foreground",
          )}
        >
          {piece
            ? furnitureName(piece)
            : t("tools.cafeVisitTracker.furniture.unknown", {
                id: placement.furnitureId,
              })}
        </span>

        <div className="flex items-center gap-3 max-md:order-last max-md:mt-2 max-md:pl-1">
          <VisitorIcons studentIds={studentIds} className="shrink-0" />

          <span className="min-w-0 text-sm text-muted-foreground md:hidden">
            {studentNames.join(", ")}
          </span>
        </div>

        <div className="flex flex-col text-sm">
          <span>
            {t("tools.cafeVisitTracker.furniture.placement", {
              cafe: placement.cafe,
              count: placement.count,
            })}
          </span>

          <span className="text-muted-foreground">
            {placement.removedOn === undefined
              ? t("tools.cafeVisitTracker.furniture.placedSince", {
                  date: formatCycleStart(placement.placedOn),
                })
              : t("tools.cafeVisitTracker.furniture.placedBetween", {
                  from: formatCycleStart(placement.placedOn),
                  to: formatCycleStart(placement.removedOn),
                })}
          </span>
        </div>
      </div>

      <Button
        variant="ghost"
        size="icon-sm"
        className="max-md:-mt-1.5"
        aria-label={t("tools.cafeVisitTracker.furniture.edit")}
        onClick={onEdit}
      >
        <PencilIcon />
      </Button>
    </div>
  );
}

function FurnitureLabel({ piece }: FurnitureLabelProps) {
  const furnitureName = useFurnitureName();

  return (
    <div className="flex min-w-0 items-center gap-3">
      <img
        src={buildFurnitureIconUrl(piece.iconName)}
        alt=""
        loading="lazy"
        className="size-12 shrink-0 object-contain"
      />

      <span className="truncate font-medium">{furnitureName(piece)}</span>
    </div>
  );
}

function PlacementDialog({
  open,
  onOpenChange,
  accountId,
  furniture,
  placement,
}: PlacementDialogProps) {
  const t = useTranslations();

  const createFurniture = useMutation(api.cafeVisits.createFurniture);
  const updateFurniture = useMutation(api.cafeVisits.updateFurniture);
  const deleteFurniture = useMutation(api.cafeVisits.deleteFurniture);

  const [furnitureId, setFurnitureId] = useState<number | null>(null);
  const [cafe, setCafe] = useState<CafeNumber>(1);
  const [count, setCount] = useState<NumericInputValue>(1);
  const [placedOn, setPlacedOn] = useState(currentCafeCycleStart);
  const [currentlyPlaced, setCurrentlyPlaced] = useState(true);
  const [removedOn, setRemovedOn] = useState(currentCafeCycleStart);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // Reset only when the dialog opens, not on every live update.
  useEffect(() => {
    if (!open) {
      return;
    }

    const current = currentCafeCycleStart();

    setFurnitureId(placement?.furnitureId ?? null);
    setCafe(placement?.cafe ?? 1);
    setCount(placement?.count ?? 1);

    setPlacedOn(placement?.placedOn ?? current);
    setCurrentlyPlaced(placement?.removedOn === undefined);
    setRemovedOn(placement?.removedOn ?? current);
    setConfirmingDelete(false);
  }, [
    open,
  ]);

  const removed = currentlyPlaced ? undefined : removedOn;
  const removedTooEarly = removed !== undefined && removed <= placedOn;

  const valid =
    furnitureId !== null &&
    count !== "" &&
    count >= 1 &&
    count <= MAX_FURNITURE_COUNT &&
    !removedTooEarly;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (!valid || saving) {
      return;
    }

    const fields = {
      cafe,
      furnitureId,
      studentIds:
        furniture.find((piece) => piece.id === furnitureId)?.studentIds ??
        placement?.studentIds ??
        [],
      count,
      placedOn,
      removedOn: removed,
    };

    setSaving(true);

    try {
      if (placement) {
        await updateFurniture({
          placementId: placement._id,
          ...fields,
        });
      } else {
        await createFurniture({
          cafeAccountId: accountId,
          ...fields,
        });
      }

      track("cafe_furniture_saved", {
        is_new: !placement,
        count,
        currently_placed: currentlyPlaced,
      });

      toast.success(t("tools.cafeVisitTracker.furniture.saved"));
      onOpenChange(false);
    } catch (error) {
      console.error(error);
      toast.error(t("tools.cafeVisitTracker.furniture.saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!placement) {
      return;
    }

    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }

    try {
      await deleteFurniture({
        placementId: placement._id,
      });

      onOpenChange(false);
    } catch (error) {
      console.error(error);
      toast.error(t("tools.cafeVisitTracker.furniture.deleteFailed"));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {placement
                ? t("tools.cafeVisitTracker.furniture.edit")
                : t("tools.cafeVisitTracker.furniture.add")}
            </DialogTitle>

            <DialogDescription>
              {t("tools.cafeVisitTracker.furniture.dialogHint")}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              className="sm:col-span-2"
              label={t("tools.cafeVisitTracker.furniture.piece")}
            >
              <FurniturePicker
                furniture={furniture}
                value={furnitureId}
                onChange={setFurnitureId}
              />
            </Field>

            <Field label={t("tools.cafeVisitTracker.furniture.cafe")}>
              <ToggleGroup
                type="single"
                variant="outline"
                value={String(cafe)}
                onValueChange={(value) => {
                  if (value) {
                    setCafe(Number(value) as CafeNumber);
                  }
                }}
              >
                {CAFES.map((number) => (
                  <ToggleGroupItem key={number} value={String(number)}>
                    {t("tools.cafeVisitTracker.cafeNumber", {
                      number,
                    })}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </Field>

            <Field
              label={t("tools.cafeVisitTracker.furniture.count")}
              htmlFor="cafe-furniture-count"
            >
              <NumericInput
                id="cafe-furniture-count"
                min={1}
                max={MAX_FURNITURE_COUNT}
                value={count}
                onValueChange={setCount}
              />
            </Field>

            <Field label={t("tools.cafeVisitTracker.furniture.placedOn")}>
              <CyclePicker
                value={placedOn}
                timeLabel={t("tools.cafeVisitTracker.cycle")}
                onChange={setPlacedOn}
              />
            </Field>

            <Field label={t("tools.cafeVisitTracker.furniture.removedOn")}>
              {currentlyPlaced ? (
                <span className="flex h-9 items-center text-sm text-muted-foreground">
                  {t("tools.cafeVisitTracker.furniture.stillPlaced")}
                </span>
              ) : (
                <CyclePicker
                  value={removedOn}
                  timeLabel={t("tools.cafeVisitTracker.cycle")}
                  onChange={setRemovedOn}
                />
              )}
            </Field>

            <div className="flex items-center gap-3 sm:col-span-2">
              <Switch
                id="cafe-furniture-placed"
                checked={currentlyPlaced}
                onCheckedChange={setCurrentlyPlaced}
              />

              <Label htmlFor="cafe-furniture-placed">
                {t("tools.cafeVisitTracker.furniture.currentlyPlaced")}
              </Label>
            </div>
          </div>

          {removedTooEarly && (
            <p className="text-sm text-destructive">
              {t("tools.cafeVisitTracker.furniture.removedBeforePlaced")}
            </p>
          )}

          <DialogFooter className="sm:justify-between">
            {placement ? (
              <Button
                type="button"
                variant={confirmingDelete ? "destructive" : "ghost"}
                className={
                  confirmingDelete ? undefined : "text-destructive sm:-ml-3"
                }
                onClick={handleDelete}
              >
                <Trash2Icon />

                {confirmingDelete
                  ? t("common.clickAgainToConfirm")
                  : t("tools.cafeVisitTracker.furniture.delete")}
              </Button>
            ) : (
              <span />
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                {t("common.cancel")}
              </Button>

              <Button type="submit" disabled={!valid || saving}>
                {placement ? t("common.saveChanges") : t("common.create")}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function FurniturePicker({ furniture, value, onChange }: FurniturePickerProps) {
  const t = useTranslations();

  const { studentMap } = useStudents();
  const furnitureName = useFurnitureName();

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const selected = furniture.find((piece) => piece.id === value);

  const shown = useMemo(() => {
    const query = normalizeStudentSearchQuery(search);

    if (!query) {
      return furniture;
    }

    const students = [
      ...new Set(furniture.flatMap((piece) => piece.studentIds)),
    ]
      .map((id) => studentMap[id])
      .filter((student): student is LayoutStudent => Boolean(student));

    const { primaryScores, secondaryScores } = orderStudentsByFuzzyNameQuery(
      students,
      query,
    );

    const scores = new Map(
      furniture.map((piece) => [
        piece.id,
        Math.max(
          commandScore(furnitureName(piece), query, []),
          ...piece.studentIds.map(
            (id) => primaryScores.get(id) ?? secondaryScores.get(id) ?? 0,
          ),
        ),
      ]),
    );

    return furniture
      .filter(
        (piece) => (scores.get(piece.id) ?? 0) > STUDENT_FUZZY_SCORE_THRESHOLD,
      )
      .sort((a, b) => (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0));
  }, [
    furniture,
    furnitureName,
    search,
    studentMap,
  ]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="h-auto min-h-9 justify-start py-1.5 font-normal"
        >
          {selected ? (
            <FurnitureLabel piece={selected} />
          ) : (
            <span className="text-muted-foreground">
              {t("tools.cafeVisitTracker.furniture.choose")}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-(--radix-popover-trigger-width) p-0">
        <Command shouldFilter={false}>
          <CommandInput
            value={search}
            onValueChange={setSearch}
            placeholder={t("tools.cafeVisitTracker.furniture.search")}
          />

          <CommandList>
            <CommandEmpty>
              {t("tools.cafeVisitTracker.furniture.noMatch")}
            </CommandEmpty>

            <CommandGroup>
              {shown.map((piece) => {
                const studentNames = piece.studentIds
                  .map((id) => studentMap[id]?.name)
                  .filter((name): name is string => Boolean(name));

                return (
                  <CommandItem
                    key={piece.id}
                    value={String(piece.id)}
                    onSelect={() => {
                      onChange(piece.id);
                      setOpen(false);
                    }}
                  >
                    <img
                      src={buildFurnitureIconUrl(piece.iconName)}
                      alt=""
                      loading="lazy"
                      className="size-10 shrink-0 object-contain"
                    />

                    <div className="flex min-w-0 flex-col">
                      <span className="truncate">{furnitureName(piece)}</span>

                      <span className="truncate text-xs text-muted-foreground">
                        {studentNames.join(", ")}
                      </span>
                    </div>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
