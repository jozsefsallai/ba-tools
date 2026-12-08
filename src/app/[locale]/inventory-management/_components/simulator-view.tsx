"use client";

import { formatDistanceToNow } from "date-fns";
import {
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
import { useEffect, useRef, useState } from "react";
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
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import { track } from "@/lib/analytics/posthog.client";
import {
  type AoiInventoryData,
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

type Snapshot = {
  board: BoardState;
  presetId: string | null;
  roundIndex: number;
};

function presetBoard(preset: InventoryManagementPreset, roundIndex: number) {
  const round = preset.rounds[Math.min(roundIndex, preset.rounds.length - 1)];

  return emptyBoard(
    round.map(({ width, height, count }) => ({
      width,
      height,
      count,
    })) as BoardState["items"],
  );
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

export function InventoryManagementSimulatorView({
  recommendedPresetIds = [],
}: {
  recommendedPresetIds?: string[];
}) {
  const t = useTranslations();
  const [ready, setReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const workerRef = useRef<Worker | null>(null);

  const searchParams = useSearchParams();

  const presetParam = searchParams.get("preset");
  const roundParam = searchParams.get("round");
  const slotParam = searchParams.get("slot");
  const presetFromSearchParams = presetParam
    ? inventoryManagementPresets.find(
        (candidate) => candidate.id === presetParam,
      )
    : undefined;

  const {
    state: snapshot,
    set: setSnapshot,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useHistory<Snapshot>(() => {
    const lastPreset =
      inventoryManagementPresets[inventoryManagementPresets.length - 1];

    return {
      board: presetBoard(lastPreset, 0),
      presetId: null,
      roundIndex: 0,
    };
  });

  const { board } = snapshot;

  const preset = snapshot.presetId
    ? (inventoryManagementPresets.find((p) => p.id === snapshot.presetId) ??
      null)
    : null;

  const [held, setHeld] = useState<HeldItem | null>(null);
  const [shownItems, setShownItems] = useState<ItemIndex[]>(ITEM_INDEXES);

  const [results, setResults] = useState<Probabilities | undefined>();
  const [calculationError, setCalculationError] = useState<string | null>(null);
  const [calculating, setCalculating] = useState(false);

  const requestsRef = useRef({
    sent: 0,
    received: 0,
    startedAt: 0,
  });

  const [saveData, setSaveData] = useState<AoiInventoryData | null>(null);

  const itemNames = ITEM_INDEXES.map((index) => {
    const presetName =
      preset?.rounds[Math.min(snapshot.roundIndex, preset.rounds.length - 1)]?.[
        index
      ]?.name;

    return (
      presetName ??
      [
        t("tools.inventoryManagement.firstItem"),
        t("tools.inventoryManagement.secondItem"),
        t("tools.inventoryManagement.thirdItem"),
      ][index]
    );
  });

  const recommendedPresets = recommendedPresetIds.flatMap((id) => {
    const match = inventoryManagementPresets.find(
      (candidate) => candidate.id === id,
    );

    return match
      ? [
          match,
        ]
      : [];
  });

  const updateBoard = (update: (board: BoardState) => BoardState) =>
    setSnapshot((current) => {
      const next = update(current.board);

      return next === current.board
        ? current
        : {
            ...current,
            board: next,
          };
    });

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
    const data = aoiInventoryStorage.get();

    const saved = data?.[slot];
    if (!saved) {
      toast.warning(t("tools.inventoryManagement.toasts.noSavedData"));
      return;
    }

    const placedItems = saved.placedItems ?? [];

    const covered = new Set(
      placedItems
        .flatMap(placedItemCells)
        .map((cell) => cellKey(cell.x, cell.y)),
    );

    const savedPreset = saved.presetId
      ? inventoryManagementPresets.find((p) => p.id === saved.presetId)
      : undefined;

    setSnapshot(() => ({
      board: {
        items: [
          saved.first,
          saved.second,
          saved.third,
        ],
        emptyCells: saved.blockedCells.filter(
          (cell) => !covered.has(cellKey(cell.x, cell.y)),
        ),
        placedItems,
      },
      presetId: savedPreset?.id ?? null,
      roundIndex: savedPreset ? (saved.roundIndex ?? 0) : 0,
    }));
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
    const loaded = inventoryManagementPresets.find((p) => p.id === id);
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
      current.emptyCells.length === 0 && current.placedItems.length === 0
        ? current
        : current.placedItems.reduce(removePlacedItem, {
            ...current,
            emptyCells: [],
          }),
    );

    setHeld(null);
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
    }, 150);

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

  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  const ingestRef = useRef(ingestSimulationResult);
  ingestRef.current = ingestSimulationResult;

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
    const parsedSlotParam = slotParam
      ? Number.parseInt(slotParam, 10)
      : undefined;

    if (
      parsedSlotParam &&
      !Number.isNaN(parsedSlotParam) &&
      parsedSlotParam >= 1 &&
      parsedSlotParam <= 3
    ) {
      handleLoad(`slot${parsedSlotParam}` as AoiInventorySlot, "url");
      return;
    }

    if (!presetFromSearchParams) {
      return;
    }

    let roundIndex = 0;

    if (roundParam) {
      const parsedRoundParam = Number.parseInt(roundParam, 10);

      if (!Number.isNaN(parsedRoundParam) && parsedRoundParam >= 1) {
        roundIndex = parsedRoundParam - 1;
      }
    }

    handlePresetLoaded(presetFromSearchParams.id, roundIndex, "url");
  }, [
    presetParam,
    roundParam,
    slotParam,
  ]);

  if (initError) {
    return (
      <MessageBox className="border-destructive bg-destructive/10 text-xl text-foreground">
        <strong>Error:</strong> {initError}
      </MessageBox>
    );
  }

  if (!ready) {
    return <MessageBox>{t("common.loadingNativeModules")}</MessageBox>;
  }

  const unopened = BOARD_CELLS - openedCells(board).length;

  function slotLabel(slot: AoiInventorySlot, index: number) {
    const saved = saveData?.[slot];

    return saved
      ? t("tools.inventoryManagement.slotLastSave", {
          number: index + 1,
          time: formatDistanceToNow(saved.savedAt, {
            addSuffix: true,
          }),
        })
      : t("tools.inventoryManagement.slotEmpty", {
          number: index + 1,
        });
  }

  const loadPresetButton = (
    <LoadInventoryPresetDialog
      onFinish={(id, roundIndex) =>
        handlePresetLoaded(id, roundIndex, "dialog")
      }
    >
      <Button variant="outline" size="sm">
        {t("tools.inventoryManagement.loadPreset")}
      </Button>
    </LoadInventoryPresetDialog>
  );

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
            {preset && snapshot.roundIndex + 1 < preset.rounds.length && (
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
                onConfirm={() =>
                  handlePresetLoaded(
                    preset.id,
                    snapshot.roundIndex + 1,
                    "next_round",
                  )
                }
              >
                <Button variant="outline" size="sm">
                  {t("tools.inventoryManagement.nextRound")}
                </Button>
              </ConfirmDialog>
            )}
            {loadPresetButton}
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
                    disabled={
                      shownItems.length === 1 && shownItems[0] === index
                    }
                    onSelect={(event) => event.preventDefault()}
                    onCheckedChange={(checked) =>
                      setShownItems((current) =>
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

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("tools.inventoryManagement.load")}
                  title={t("tools.inventoryManagement.load")}
                >
                  <FolderOpenIcon />
                </Button>
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end">
                {SLOTS.map((slot, index) => (
                  <DropdownMenuItem
                    key={slot}
                    disabled={!saveData?.[slot]}
                    onSelect={() => handleLoad(slot)}
                  >
                    {slotLabel(slot, index)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("tools.inventoryManagement.save")}
                  title={t("tools.inventoryManagement.save")}
                >
                  <SaveIcon />
                </Button>
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end">
                {SLOTS.map((slot, index) => (
                  <DropdownMenuItem
                    key={slot}
                    onSelect={() => handleSave(slot)}
                  >
                    {slotLabel(slot, index)}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button variant="ghost" size="sm" onClick={handleReset}>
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
    </div>
  );
}
