"use client";

import { formatDistanceToNow } from "date-fns";
import {
  CheckCircle2Icon,
  ChevronDownIcon,
  EraserIcon,
  EyeIcon,
  FolderOpenIcon,
  LightbulbIcon,
  LoaderCircleIcon,
  Redo2Icon,
  SaveIcon,
  Undo2Icon,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import {
  Board,
  type HeldItem,
  type Probabilities,
} from "@/app/[locale]/inventory-management/_components/board";
import { ItemTray } from "@/app/[locale]/inventory-management/_components/item-tray";
import { RecommendedPresetCard } from "@/app/[locale]/inventory-management/_components/recommended-preset-card";
import {
  BOARD_CELLS,
  type BoardState,
  cellKey,
  emptyBoard,
  ITEM_INDEXES,
  type ItemIndex,
  openedCells,
  placedItemCells,
  placeItem,
  removePlacedItem,
  setCellsEmpty,
  updateItem,
} from "@/app/[locale]/inventory-management/_lib/board";
import { paletteClassName } from "@/app/[locale]/inventory-management/_lib/palette";
import {
  type InventoryManagementPreset,
  inventoryManagementPresets,
} from "@/app/[locale]/inventory-management/_lib/presets";
import { useHistory } from "@/app/[locale]/inventory-management/_lib/use-history";
import { MessageBox } from "@/components/common/message-box";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { LoadInventoryPresetDialog } from "@/components/dialogs/load-inventory-management-preset-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import { useNavigationGuard } from "@/hooks/use-navigation-guard";
import { track } from "@/lib/analytics/posthog.client";
import {
  type AoiInventoryData,
  type AoiInventoryDataSlot,
  type AoiInventorySlot,
  aoiInventoryStorage,
} from "@/lib/storage/aoi-inventory";
import { cn } from "@/lib/utils";
import { createNativeModulesWorker } from "@/workers/create-native-modules-worker";
import type {
  InitEvent,
  InventoryManagementResult,
  SimulateInventoryManagementEvent,
  WorkerResponse,
} from "@/workers/types";

const SLOTS: AoiInventorySlot[] = [
  "slot1",
  "slot2",
  "slot3",
];

// The spinner only shows when a calculation takes longer than this.
const CALCULATING_INDICATOR_DELAY_MS = 150;

type Snapshot = {
  board: BoardState;
  presetId: string | null;
  roundIndex: number;
};

type ShownItemsMenuProps = {
  shownItems: ItemIndex[];
  itemNames: string[];
  onChange: Dispatch<SetStateAction<ItemIndex[]>>;
};

type SlotMenuProps = {
  icon: ReactNode;
  label: string;
  saveData: AoiInventoryData | null;
  savedOnly?: boolean;
  onSelect: (slot: AoiInventorySlot) => void;
};

type RoundCompleteBannerProps = {
  hasNextRound: boolean;
  onNextRound: () => void;
  onReset: () => void;
};

function findPreset(id: string | null | undefined) {
  if (!id) {
    return undefined;
  }

  return inventoryManagementPresets.find((preset) => preset.id === id);
}

function presetRound(preset: InventoryManagementPreset, roundIndex: number) {
  return preset.rounds[Math.min(roundIndex, preset.rounds.length - 1)];
}

function presetBoard(preset: InventoryManagementPreset, roundIndex: number) {
  const round = presetRound(preset, roundIndex);

  return emptyBoard(
    round.map(({ width, height, count }) => ({
      width,
      height,
      count,
    })) as BoardState["items"],
  );
}

function initialSnapshot(): Snapshot {
  const lastPreset =
    inventoryManagementPresets[inventoryManagementPresets.length - 1];

  return {
    board: presetBoard(lastPreset, 0),
    presetId: null,
    roundIndex: 0,
  };
}

function savedBoard(saved: AoiInventoryDataSlot): BoardState {
  const placedItems = saved.placedItems ?? [];

  const covered = new Set(
    placedItems.flatMap(placedItemCells).map((cell) => cellKey(cell.x, cell.y)),
  );

  return {
    items: [
      saved.first,
      saved.second,
      saved.third,
    ],
    emptyCells: saved.blockedCells.filter(
      (cell) => !covered.has(cellKey(cell.x, cell.y)),
    ),
    placedItems,
  };
}

function isBoardEmpty(board: BoardState) {
  return board.emptyCells.length === 0 && board.placedItems.length === 0;
}

function parseSlotParam(slotParam: string | null) {
  const slot = slotParam ? Number.parseInt(slotParam, 10) : Number.NaN;

  if (slot >= 1 && slot <= SLOTS.length) {
    return SLOTS[slot - 1];
  }

  return undefined;
}

function parseRoundParam(roundParam: string | null) {
  const round = roundParam ? Number.parseInt(roundParam, 10) : Number.NaN;

  return round >= 1 ? round - 1 : 0;
}

function isTyping(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      [
        "INPUT",
        "TEXTAREA",
        "SELECT",
      ].includes(target.tagName))
  );
}

function ShownItemsMenu({
  shownItems,
  itemNames,
  onChange,
}: ShownItemsMenuProps) {
  const t = useTranslations();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="max-w-56 min-w-0"
          title={t("tools.inventoryManagement.displayedItems")}
          aria-label={t("tools.inventoryManagement.displayedItems")}
        >
          <EyeIcon />

          <span className="truncate">
            {shownItems.length === ITEM_INDEXES.length
              ? t("tools.inventoryManagement.chances.all")
              : shownItems.map((index) => index + 1).join(" + ")}
          </span>

          <ChevronDownIcon className="opacity-50" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end">
        <DropdownMenuLabel>
          {t("tools.inventoryManagement.displayedItems")}
        </DropdownMenuLabel>

        {ITEM_INDEXES.map((index) => (
          <DropdownMenuCheckboxItem
            key={index}
            checked={shownItems.includes(index)}
            // At least one item stays shown.
            disabled={shownItems.length === 1 && shownItems[0] === index}
            onSelect={(event) => event.preventDefault()}
            onCheckedChange={(checked) =>
              onChange((current) =>
                ITEM_INDEXES.filter((other) =>
                  other === index ? checked : current.includes(other),
                ),
              )
            }
          >
            <span
              className="size-3 shrink-0 rounded-[3px]"
              style={{
                backgroundColor: `var(--item-${index})`,
              }}
              aria-hidden="true"
            />

            {itemNames[index]}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SlotMenu({
  icon,
  label,
  saveData,
  savedOnly = false,
  onSelect,
}: SlotMenuProps) {
  const t = useTranslations();

  function slotLabel(slot: AoiInventorySlot, index: number) {
    const saved = saveData?.[slot];

    if (!saved) {
      return t("tools.inventoryManagement.slotEmpty", {
        number: index + 1,
      });
    }

    return t("tools.inventoryManagement.slotLastSave", {
      number: index + 1,
      time: formatDistanceToNow(saved.savedAt, {
        addSuffix: true,
      }),
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={label} title={label}>
          {icon}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end">
        {SLOTS.map((slot, index) => (
          <DropdownMenuItem
            key={slot}
            disabled={savedOnly && !saveData?.[slot]}
            onSelect={() => onSelect(slot)}
          >
            {slotLabel(slot, index)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function RoundCompleteBanner({
  hasNextRound,
  onNextRound,
  onReset,
}: RoundCompleteBannerProps) {
  const t = useTranslations();

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] px-4 py-3"
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <CheckCircle2Icon
          className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
          aria-hidden="true"
        />

        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">
            {t("tools.inventoryManagement.roundComplete.title")}
          </p>

          <p className="text-sm text-muted-foreground">
            {hasNextRound
              ? t(
                  "tools.inventoryManagement.roundComplete.nextRoundDescription",
                )
              : t("tools.inventoryManagement.roundComplete.resetDescription")}
          </p>
        </div>
      </div>

      {hasNextRound ? (
        <Button size="sm" onClick={onNextRound}>
          {t("tools.inventoryManagement.nextRound")}
        </Button>
      ) : (
        <Button variant="outline" size="sm" onClick={onReset}>
          <EraserIcon />
          {t("tools.inventoryManagement.reset")}
        </Button>
      )}
    </div>
  );
}

export function InventoryManagementSimulatorView({
  recommendedPresetIds = [],
}: {
  recommendedPresetIds?: string[];
}) {
  const t = useTranslations();

  const searchParams = useSearchParams();

  const {
    state: snapshot,
    set: setSnapshot,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useHistory<Snapshot>(initialSnapshot);

  const [ready, setReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [held, setHeld] = useState<HeldItem | null>(null);
  const [shownItems, setShownItems] = useState<ItemIndex[]>(ITEM_INDEXES);
  const [results, setResults] = useState<Probabilities | undefined>();
  const [calculationError, setCalculationError] = useState<string | null>(null);
  const [calculating, setCalculating] = useState(false);
  const [saveData, setSaveData] = useState<AoiInventoryData | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<Snapshot | null>(null);

  const workerRef = useRef<Worker | null>(null);

  const requestsRef = useRef({
    sent: 0,
    received: 0,
    startedAt: 0,
  });

  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  const ingestRef = useRef(ingestSimulationResult);
  ingestRef.current = ingestSimulationResult;

  const presetParam = searchParams.get("preset");
  const roundParam = searchParams.get("round");
  const slotParam = searchParams.get("slot");
  const presetFromSearchParams = findPreset(presetParam);

  const { board } = snapshot;
  const preset = findPreset(snapshot.presetId) ?? null;
  const round = preset ? presetRound(preset, snapshot.roundIndex) : undefined;
  const boardEmpty = isBoardEmpty(board);

  const roundComplete =
    !boardEmpty && board.items.every((item) => item.count === 0);

  const hasNextRound =
    preset !== null && snapshot.roundIndex + 1 < preset.rounds.length;

  const hasUnsavedProgress =
    !boardEmpty && !roundComplete && snapshot !== savedSnapshot;

  const navigationGuard = useNavigationGuard({
    enabled: hasUnsavedProgress,
  });

  const defaultItemNames = [
    t("tools.inventoryManagement.firstItem"),
    t("tools.inventoryManagement.secondItem"),
    t("tools.inventoryManagement.thirdItem"),
  ];

  const itemNames = ITEM_INDEXES.map(
    (index) => round?.[index]?.name ?? defaultItemNames[index],
  );

  const recommendedPresets = recommendedPresetIds.flatMap(
    (id) => findPreset(id) ?? [],
  );

  function updateBoard(update: (board: BoardState) => BoardState) {
    setSnapshot((current) => {
      const next = update(current.board);

      return next === current.board
        ? current
        : {
            ...current,
            board: next,
          };
    });
  }

  useEffect(() => {
    if (held && board.items[held.item].count === 0) {
      setHeld(null);
    }
  }, [
    held,
    board,
  ]);

  function hold(next: HeldItem | null) {
    if (next && board.items[next.item].count === 0) {
      return;
    }

    setHeld(next);
  }

  function rotateHeld() {
    setHeld((current) =>
      current
        ? {
            ...current,
            rotated: !current.rotated,
          }
        : current,
    );
  }

  function handleLoad(
    slot: AoiInventorySlot,
    source: "button" | "url" = "button",
  ) {
    const saved = aoiInventoryStorage.get()?.[slot];

    if (!saved) {
      toast.warning(t("tools.inventoryManagement.toasts.noSavedData"));
      return;
    }

    const savedPreset = findPreset(saved.presetId);

    const next: Snapshot = {
      board: savedBoard(saved),
      presetId: savedPreset?.id ?? null,
      roundIndex: savedPreset ? (saved.roundIndex ?? 0) : 0,
    };

    setSnapshot(() => next);
    setSavedSnapshot(next);

    setHeld(null);

    toast.success(t("tools.inventoryManagement.toasts.dataLoaded"));

    track("inventory_layout_loaded", {
      slot,
      source,
    });
  }

  function handleSave(slot: AoiInventorySlot) {
    const slotData = {
      savedAt: Date.now(),
      presetId: preset?.id,
      roundIndex: snapshot.roundIndex,
      first: board.items[0],
      second: board.items[1],
      third: board.items[2],
      blockedCells: openedCells(board),
      placedItems: board.placedItems,
    };

    const next = {
      ...(aoiInventoryStorage.get() ?? {}),
      [slot]: slotData,
    };

    aoiInventoryStorage.set(next);
    setSaveData(next);
    setSavedSnapshot(snapshot);

    toast.success(t("tools.inventoryManagement.toasts.dataSaved"));

    track("inventory_layout_saved", {
      slot,
    });
  }

  function handlePresetLoaded(
    id: string,
    roundIndex: number,
    source: "recommended" | "dialog" | "next_round" | "url" = "dialog",
  ) {
    const loaded = findPreset(id);

    if (!loaded) {
      toast.error(t("tools.inventoryManagement.toasts.presetNotFound"));
      return;
    }

    if (roundIndex < 0) {
      toast.error(t("tools.inventoryManagement.toasts.invalidRound"));
      return;
    }

    setSnapshot(() => ({
      board: presetBoard(loaded, roundIndex),
      presetId: loaded.id,
      roundIndex,
    }));

    setHeld(null);

    toast.success(
      t("tools.inventoryManagement.toasts.presetLoaded", {
        name: loaded.name,
        round: roundIndex + 1,
      }),
    );

    track("inventory_preset_loaded", {
      preset_id: loaded.id,
      round_index: roundIndex,
      source,
    });
  }

  function handleReset() {
    updateBoard((current) =>
      isBoardEmpty(current)
        ? current
        : current.placedItems.reduce(removePlacedItem, {
            ...current,
            emptyCells: [],
          }),
    );

    setHeld(null);
  }

  function handleRestartRound() {
    if (preset) {
      updateBoard(() => presetBoard(preset, snapshot.roundIndex));
      setHeld(null);
      return;
    }

    handleReset();
  }

  function handleNextRound() {
    if (!preset) {
      return;
    }

    handlePresetLoaded(preset.id, snapshot.roundIndex + 1, "next_round");
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (isTyping(event.target) || event.altKey) {
        return;
      }

      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (mod && key === "z") {
        event.preventDefault();

        if (event.shiftKey) {
          redo();
        } else {
          undo();
        }

        return;
      }

      if (mod && key === "y") {
        event.preventDefault();
        redo();
        return;
      }

      if (mod || document.querySelector("[role=dialog]")) {
        return;
      }

      if (key === "escape") {
        setHeld(null);
      } else if (key === "r") {
        rotateHeld();
      } else if (
        [
          "1",
          "2",
          "3",
        ].includes(key)
      ) {
        const index = (Number(key) - 1) as ItemIndex;

        setHeld((current) =>
          current?.item === index || board.items[index].count === 0
            ? null
            : {
                item: index,
                rotated: false,
              },
        );
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    board,
    undo,
    redo,
  ]);

  useEffect(() => {
    if (!ready || !workerRef.current) {
      return;
    }

    const requests = requestsRef.current;

    requests.sent++;
    requests.startedAt = performance.now();

    const timer = setTimeout(() => {
      if (requests.received < requests.sent) {
        setCalculating(true);
      }
    }, CALCULATING_INDICATOR_DELAY_MS);

    workerRef.current.postMessage({
      type: "simulate_inventory_management",
      payload: {
        items: board.items,
        blockedCells: openedCells(board),
      },
    } satisfies SimulateInventoryManagementEvent);

    return () => clearTimeout(timer);
  }, [
    ready,
    board,
  ]);

  function ingestSimulationResult({
    result,
    error,
  }: InventoryManagementResult) {
    const requests = requestsRef.current;

    requests.received++;

    // Only the latest request's result is shown.
    if (requests.received < requests.sent) {
      return;
    }

    setCalculating(false);

    if (error === "no_valid_layouts") {
      setCalculationError(t("tools.inventoryManagement.toasts.noValidLayouts"));
    } else if (error === "invalid_input") {
      setCalculationError(t("tools.inventoryManagement.toasts.invalidInput"));
    } else if (error) {
      setCalculationError(
        t("tools.inventoryManagement.toasts.simulationFailed"),
      );
    } else {
      setCalculationError(null);
    }

    setResults(result ?? undefined);

    track("inventory_simulation_completed", {
      failed: Boolean(error),
      preset_id: snapshotRef.current.presetId,
      round_index: snapshotRef.current.presetId
        ? snapshotRef.current.roundIndex
        : null,
      blocked_cell_count: openedCells(snapshotRef.current.board).length,
      duration_ms: Math.round(performance.now() - requests.startedAt),
    });
  }

  useEffect(() => {
    const worker = createNativeModulesWorker();

    workerRef.current = worker;

    worker.addEventListener(
      "message",
      (event: MessageEvent<WorkerResponse>) => {
        switch (event.data.type) {
          case "init": {
            setReady(event.data.success);
            setInitError(event.data.error ?? null);
            break;
          }

          case "simulate_inventory_management": {
            ingestRef.current(event.data.result);
            break;
          }
        }
      },
    );

    worker.postMessage({
      type: "init",
      payload: {
        baseUrl: window.location.origin,
      },
    } satisfies InitEvent);

    setSaveData(aoiInventoryStorage.get());

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const slot = parseSlotParam(slotParam);

    if (slot) {
      handleLoad(slot, "url");
      return;
    }

    if (presetFromSearchParams) {
      handlePresetLoaded(
        presetFromSearchParams.id,
        parseRoundParam(roundParam),
        "url",
      );
    }
  }, [
    presetParam,
    roundParam,
    slotParam,
  ]);

  if (initError) {
    return (
      <MessageBox className="border-destructive bg-destructive/10 text-xl text-foreground">
        {t.rich("tools.inventoryManagement.initError", {
          error: initError,
          strong: (children) => <strong>{children}</strong>,
        })}
      </MessageBox>
    );
  }

  if (!ready) {
    return <MessageBox>{t("common.loadingNativeModules")}</MessageBox>;
  }

  const unopened = BOARD_CELLS - openedCells(board).length;

  return (
    <div
      className={cn(
        paletteClassName,
        "flex min-w-0 flex-col items-center gap-6",
      )}
    >
      {!preset && !presetFromSearchParams && recommendedPresets.length > 0 && (
        <RecommendedPresetCard
          presets={recommendedPresets}
          onApply={(recommended) =>
            handlePresetLoaded(recommended.id, 0, "recommended")
          }
        />
      )}

      <div className="flex w-full max-w-[40rem] flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {preset ? (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold" title={preset.name}>
                {preset.name}
              </p>

              <p className="text-sm text-muted-foreground">
                {t("tools.inventoryManagement.roundNumber", {
                  round: snapshot.roundIndex + 1,
                })}
              </p>
            </div>
          ) : (
            <div className="flex-1" />
          )}

          <div className="flex items-center gap-2">
            {hasNextRound &&
              (roundComplete || boardEmpty ? (
                <Button variant="outline" size="sm" onClick={handleNextRound}>
                  {t("tools.inventoryManagement.nextRound")}
                </Button>
              ) : (
                <ConfirmDialog
                  title={t("tools.inventoryManagement.confirmNextRound.title")}
                  description={t(
                    "tools.inventoryManagement.confirmNextRound.description",
                  )}
                  confirmText={t(
                    "tools.inventoryManagement.confirmNextRound.confirm",
                  )}
                  cancelText={t(
                    "tools.inventoryManagement.confirmNextRound.cancel",
                  )}
                  onConfirm={handleNextRound}
                >
                  <Button variant="outline" size="sm">
                    {t("tools.inventoryManagement.nextRound")}
                  </Button>
                </ConfirmDialog>
              ))}

            <LoadInventoryPresetDialog
              onFinish={(id, roundIndex) =>
                handlePresetLoaded(id, roundIndex, "dialog")
              }
            >
              <Button variant="outline" size="sm">
                {t("tools.inventoryManagement.loadPreset")}
              </Button>
            </LoadInventoryPresetDialog>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            <strong>{t("tools.inventoryManagement.remainingSlots")}</strong>{" "}
            <span className="tabular-nums">
              {unopened} / {BOARD_CELLS}
            </span>
            {calculating && (
              <LoaderCircleIcon
                className="ml-2 inline size-3.5 animate-spin align-[-2px]"
                aria-label={t("tools.inventoryManagement.board.calculating")}
              />
            )}
          </p>

          <div className="flex flex-wrap items-center gap-1">
            <ShownItemsMenu
              shownItems={shownItems}
              itemNames={itemNames}
              onChange={setShownItems}
            />

            <Button
              variant="ghost"
              size="icon-sm"
              disabled={!canUndo}
              onClick={undo}
              aria-label={t("tools.inventoryManagement.undo")}
              title={t("tools.inventoryManagement.undoShortcut")}
            >
              <Undo2Icon />
            </Button>

            <Button
              variant="ghost"
              size="icon-sm"
              disabled={!canRedo}
              onClick={redo}
              aria-label={t("tools.inventoryManagement.redo")}
              title={t("tools.inventoryManagement.redoShortcut")}
            >
              <Redo2Icon />
            </Button>

            <SlotMenu
              icon={<FolderOpenIcon />}
              label={t("tools.inventoryManagement.load")}
              saveData={saveData}
              savedOnly
              onSelect={(slot) => handleLoad(slot)}
            />

            <SlotMenu
              icon={<SaveIcon />}
              label={t("tools.inventoryManagement.save")}
              saveData={saveData}
              onSelect={handleSave}
            />

            <Button
              variant="ghost"
              size="sm"
              disabled={boardEmpty}
              onClick={handleReset}
            >
              <EraserIcon />
              {t("tools.inventoryManagement.reset")}
            </Button>
          </div>
        </div>

        <Board
          board={board}
          probabilities={calculationError ? undefined : results}
          shownItems={shownItems}
          itemNames={itemNames}
          held={held}
          onPlace={(placed) => {
            updateBoard((current) => placeItem(current, placed));
            setHeld(null);
          }}
          onRemove={(placed) =>
            updateBoard((current) => removePlacedItem(current, placed))
          }
          onSetCellsEmpty={(cells, open) =>
            updateBoard((current) => setCellsEmpty(current, cells, open))
          }
          onRotate={rotateHeld}
        />

        {roundComplete && (
          <RoundCompleteBanner
            hasNextRound={hasNextRound}
            onNextRound={handleNextRound}
            onReset={handleRestartRound}
          />
        )}

        {calculationError && (
          <p className="text-sm text-destructive" role="alert">
            {calculationError}
          </p>
        )}

        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <LightbulbIcon
            className="mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />

          <span>
            {t.rich("tools.inventoryManagement.board.rotateTip", {
              strong: (chunks) => (
                <strong className="text-foreground">{chunks}</strong>
              ),
              key: (chunks) => <Kbd>{chunks}</Kbd>,
            })}
          </span>
        </p>
      </div>

      <ItemTray
        board={board}
        itemNames={itemNames}
        held={held}
        onChange={(index, changes) =>
          updateBoard((current) => updateItem(current, index, changes))
        }
        onHold={hold}
        onRotate={rotateHeld}
      />

      <Dialog
        open={navigationGuard.active}
        onOpenChange={(open) => {
          if (!open) {
            navigationGuard.reject();
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t("tools.inventoryManagement.leaveDialog.title")}
            </DialogTitle>

            <DialogDescription>
              {t("tools.inventoryManagement.leaveDialog.description")}
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button variant="outline" onClick={navigationGuard.reject}>
              {t("tools.inventoryManagement.leaveDialog.stay")}
            </Button>

            <Button variant="destructive" onClick={navigationGuard.accept}>
              {t("tools.inventoryManagement.leaveDialog.leave")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
