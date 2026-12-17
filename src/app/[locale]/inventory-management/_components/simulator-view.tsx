"use client";

import {
  CheckCircle2Icon,
  ChevronDownIcon,
  EraserIcon,
  EyeIcon,
  LightbulbIcon,
  LoaderCircleIcon,
  Redo2Icon,
  Undo2Icon,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  type Dispatch,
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
  SaveBar,
  type SaveStatus,
} from "@/app/[locale]/inventory-management/_components/save-bar";
import {
  BOARD_CELLS,
  type BoardState,
  emptyBoard,
  ITEM_INDEXES,
  type ItemIndex,
  openedCells,
  placeItem,
  removePlacedItem,
  setCellsEmpty,
  updateItem,
} from "@/app/[locale]/inventory-management/_lib/board";
import { paletteClassName } from "@/app/[locale]/inventory-management/_lib/palette";
import {
  findPreset,
  type InventoryManagementPreset,
  inventoryManagementPresets,
} from "@/app/[locale]/inventory-management/_lib/presets";
import {
  type InventorySave,
  isSameSave,
  isSameSnapshot,
  type SaveRef,
  type Snapshot,
} from "@/app/[locale]/inventory-management/_lib/saves";
import { useHistory } from "@/app/[locale]/inventory-management/_lib/use-history";
import { useInventorySaves } from "@/app/[locale]/inventory-management/_lib/use-inventory-saves";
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
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import { useNavigationGuard } from "@/hooks/use-navigation-guard";
import { track } from "@/lib/analytics/posthog.client";
import { getErrorMessage } from "@/lib/convex-error";
import { cn } from "@/lib/utils";
import { createNativeModulesWorker } from "@/workers/create-native-modules-worker";
import type {
  InitEvent,
  InventoryManagementResult,
  SimulateInventoryManagementEvent,
  WorkerResponse,
} from "@/workers/types";

// The spinner only shows when a calculation takes longer than this.
const CALCULATING_INDICATOR_DELAY_MS = 150;

type ShownItemsMenuProps = {
  shownItems: ItemIndex[];
  itemNames: string[];
  onChange: Dispatch<SetStateAction<ItemIndex[]>>;
};

type RoundCompleteBannerProps = {
  hasNextRound: boolean;
  onNextRound: () => void;
  onReset: () => void;
};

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

function firstRoundSnapshot(
  preset: InventoryManagementPreset | null,
): Snapshot {
  if (!preset) {
    return initialSnapshot();
  }

  return {
    board: presetBoard(preset, 0),
    presetId: preset.id,
    roundIndex: 0,
  };
}

function savedSnapshotOf(save: InventorySave): Snapshot {
  const preset = findPreset(save.presetId);

  return {
    board: save.board,
    presetId: preset?.id ?? null,
    roundIndex: preset ? save.roundIndex : 0,
  };
}

function isBoardEmpty(board: BoardState) {
  return board.emptyCells.length === 0 && board.placedItems.length === 0;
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
    reset: resetSnapshot,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useHistory<Snapshot>(initialSnapshot);

  const inventorySaves = useInventorySaves();

  const [ready, setReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [held, setHeld] = useState<HeldItem | null>(null);
  const [shownItems, setShownItems] = useState<ItemIndex[]>(ITEM_INDEXES);
  const [results, setResults] = useState<Probabilities | undefined>();
  const [calculationError, setCalculationError] = useState<string | null>(null);
  const [calculating, setCalculating] = useState(false);
  const [activeSaveRef, setActiveSaveRef] = useState<SaveRef | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<Snapshot | null>(null);
  const [saving, setSaving] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [pendingOpen, setPendingOpen] = useState<InventorySave | null>(null);
  const [loadedBoard, setLoadedBoard] = useState(snapshot.board);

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

  const saveRef = useRef(handleSave);
  saveRef.current = handleSave;

  const latestActiveSaveRef = useRef(activeSaveRef);
  latestActiveSaveRef.current = activeSaveRef;

  const switchingRef = useRef(false);

  const deletingRef = useRef<SaveRef | null>(null);

  const movingSavesRef = useRef(false);

  const presetParam = searchParams.get("preset");
  const roundParam = searchParams.get("round");
  const presetFromSearchParams = findPreset(presetParam);

  const { board } = snapshot;
  const preset = findPreset(snapshot.presetId) ?? null;
  const round = preset ? presetRound(preset, snapshot.roundIndex) : undefined;
  const boardEmpty = isBoardEmpty(board);

  const roundComplete =
    !boardEmpty && board.items.every((item) => item.count === 0);

  const hasNextRound =
    preset !== null && snapshot.roundIndex + 1 < preset.rounds.length;

  const activeSave =
    inventorySaves.saves.find((save) => isSameSave(save, activeSaveRef)) ??
    null;

  const hasUnsavedChanges =
    activeSaveRef !== null && snapshot !== savedSnapshot;

  const boardChanged = board !== loadedBoard;

  const hasUnsavedProgress =
    hasUnsavedChanges || (!activeSaveRef && boardChanged && !roundComplete);

  const saveStatus = getSaveStatus();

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
    if (switchingRef.current) {
      return;
    }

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

  function getSaveStatus(): SaveStatus {
    if (!activeSaveRef) {
      return "unsaved";
    }

    if (saving || switching) {
      return "saving";
    }

    return hasUnsavedChanges ? "changed" : "saved";
  }

  function undoUnlessSwitching() {
    if (!switchingRef.current) {
      undo();
    }
  }

  function redoUnlessSwitching() {
    if (!switchingRef.current) {
      redo();
    }
  }

  function startSwitching() {
    switchingRef.current = true;
    setSwitching(true);
  }

  function stopSwitching() {
    switchingRef.current = false;
    setSwitching(false);
  }

  function showSaveError(error: unknown) {
    console.error(error);

    toast.error(
      t("tools.inventoryManagement.saves.toasts.saveFailed", {
        error: getErrorMessage(error),
      }),
    );
  }

  async function writeActiveSave() {
    const target = activeSaveRef;

    if (!target || !hasUnsavedChanges) {
      return;
    }

    const written = snapshot;

    setSaving(true);

    try {
      await inventorySaves.writeBoard(target, written);

      if (isSameSave(latestActiveSaveRef.current, target)) {
        setSavedSnapshot(written);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSave() {
    if (saving || switching || !hasUnsavedChanges || !activeSaveRef) {
      return;
    }

    try {
      await writeActiveSave();

      track("inventory_save_updated", {
        location: activeSaveRef.location,
      });
    } catch (error) {
      showSaveError(error);
    }
  }

  function attachSave(ref: SaveRef, saved: Snapshot) {
    setActiveSaveRef({
      id: ref.id,
      location: ref.location,
    });

    setSavedSnapshot(saved);
    setLoadedBoard(saved.board);
  }

  function requestOpenSave(save: InventorySave) {
    if (saving || switching || isSameSave(save, activeSaveRef)) {
      return;
    }

    if (!activeSaveRef && boardChanged && !roundComplete) {
      setPendingOpen(save);

      return;
    }

    openSave(save);
  }

  async function openSave(save: InventorySave) {
    startSwitching();

    try {
      await writeActiveSave();
    } catch (error) {
      showSaveError(error);
      stopSwitching();
      return;
    }

    const next = savedSnapshotOf(save);

    attachSave(save, next);
    resetSnapshot(next);
    setHeld(null);
    stopSwitching();

    toast.success(
      t("tools.inventoryManagement.saves.toasts.opened", {
        name: save.name,
      }),
    );

    track("inventory_save_opened", {
      location: save.location,
    });
  }

  async function handleCreateSave(name: string) {
    if (saving || switching) {
      return false;
    }

    const startOver = activeSaveRef !== null;

    if (startOver) {
      startSwitching();
    }

    try {
      await writeActiveSave();
    } catch (error) {
      showSaveError(error);
      stopSwitching();
      return false;
    }

    const next = startOver ? firstRoundSnapshot(preset) : snapshot;

    try {
      const ref = await inventorySaves.createSave(name, next);

      if (startOver) {
        resetSnapshot(next);
        setHeld(null);
      }

      attachSave(ref, next);

      toast.success(
        t("tools.inventoryManagement.saves.toasts.created", {
          name,
        }),
      );

      track("inventory_save_created", {
        location: ref.location,
        started_over: startOver,
      });

      return true;
    } catch (error) {
      toast.error(getErrorMessage(error));
      return false;
    } finally {
      stopSwitching();
    }
  }

  async function handleRenameSave(save: InventorySave, name: string) {
    try {
      await inventorySaves.renameSave(save, name);
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error));
      return false;
    }
  }

  async function handleDeleteSave(save: InventorySave) {
    deletingRef.current = save;

    try {
      await inventorySaves.deleteSave(save);

      if (isSameSave(save, latestActiveSaveRef.current)) {
        setActiveSaveRef(null);
        setSavedSnapshot(null);
      }

      toast.success(
        t("tools.inventoryManagement.saves.toasts.deleted", {
          name: save.name,
        }),
      );
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      deletingRef.current = null;
    }
  }

  async function handleMoveToAccount() {
    movingSavesRef.current = true;

    try {
      const movedIds = await inventorySaves.moveDeviceSavesToAccount();

      if (movedIds.size === 0) {
        return;
      }

      setActiveSaveRef((current) => {
        const movedId =
          current?.location === "device" ? movedIds.get(current.id) : undefined;

        return movedId
          ? {
              id: movedId,
              location: "account",
            }
          : current;
      });

      toast.success(
        t("tools.inventoryManagement.saves.toasts.moved", {
          count: movedIds.size,
        }),
      );

      track("inventory_saves_moved_to_account", {
        count: movedIds.size,
      });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      movingSavesRef.current = false;
    }
  }

  useEffect(() => {
    if (
      activeSaveRef &&
      !activeSave &&
      !inventorySaves.loading &&
      !movingSavesRef.current &&
      !(deletingRef.current && isSameSave(deletingRef.current, activeSaveRef))
    ) {
      setActiveSaveRef(null);
      setSavedSnapshot(null);
    }
  }, [
    activeSaveRef,
    activeSave,
    inventorySaves.loading,
  ]);

  useEffect(() => {
    if (
      !activeSave ||
      !savedSnapshot ||
      hasUnsavedChanges ||
      saving ||
      switching
    ) {
      return;
    }

    const saved = savedSnapshotOf(activeSave);

    if (isSameSnapshot(saved, savedSnapshot)) {
      return;
    }

    attachSave(activeSave, saved);
    resetSnapshot(saved);
    setHeld(null);

    toast.info(
      t("tools.inventoryManagement.saves.toasts.updatedElsewhere", {
        name: activeSave.name,
      }),
    );
  }, [
    activeSave,
    savedSnapshot,
    hasUnsavedChanges,
    saving,
    switching,
  ]);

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

    if (switchingRef.current) {
      return;
    }

    const nextBoard = presetBoard(loaded, roundIndex);

    setSnapshot(() => ({
      board: nextBoard,
      presetId: loaded.id,
      roundIndex,
    }));

    setLoadedBoard(nextBoard);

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
          redoUnlessSwitching();
        } else {
          undoUnlessSwitching();
        }

        return;
      }

      if (mod && key === "s") {
        event.preventDefault();
        saveRef.current();
        return;
      }

      if (mod && key === "y") {
        event.preventDefault();
        redoUnlessSwitching();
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

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  useEffect(() => {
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
      {!activeSaveRef &&
        !preset &&
        !presetFromSearchParams &&
        recommendedPresets.length > 0 && (
          <RecommendedPresetCard
            presets={recommendedPresets}
            onApply={(recommended) =>
              handlePresetLoaded(recommended.id, 0, "recommended")
            }
          />
        )}

      <div className="flex w-full max-w-[40rem] flex-col gap-3">
        <SaveBar
          saves={inventorySaves.saves}
          loading={inventorySaves.loading}
          moving={inventorySaves.moving}
          activeSave={activeSave}
          status={saveStatus}
          isAuthenticated={inventorySaves.isAuthenticated}
          newSaveLocation={inventorySaves.newSaveLocation}
          deviceSaveCount={inventorySaves.deviceSaveCount}
          canSaveBoard={boardChanged || preset !== null}
          onOpen={requestOpenSave}
          onSave={handleSave}
          onCreate={handleCreateSave}
          onRename={handleRenameSave}
          onDelete={handleDeleteSave}
          onMoveToAccount={handleMoveToAccount}
        />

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
              onClick={undoUnlessSwitching}
              aria-label={t("tools.inventoryManagement.undo")}
              title={t("tools.inventoryManagement.undoShortcut")}
            >
              <Undo2Icon />
            </Button>

            <Button
              variant="ghost"
              size="icon-sm"
              disabled={!canRedo}
              onClick={redoUnlessSwitching}
              aria-label={t("tools.inventoryManagement.redo")}
              title={t("tools.inventoryManagement.redoShortcut")}
            >
              <Redo2Icon />
            </Button>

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

      <ConfirmDialog
        open={pendingOpen !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingOpen(null);
          }
        }}
        title={t("tools.inventoryManagement.saves.discardDialog.title", {
          name: pendingOpen?.name ?? "",
        })}
        description={t(
          "tools.inventoryManagement.saves.discardDialog.description",
        )}
        confirmText={t("tools.inventoryManagement.saves.discardDialog.confirm")}
        confirmVariant="destructive"
        onConfirm={() => {
          if (pendingOpen) {
            openSave(pendingOpen);
          }
        }}
      />
    </div>
  );
}
