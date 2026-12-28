"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import type { LucideIcon } from "lucide-react";
import {
  CameraIcon,
  EllipsisIcon,
  Grid2x2PlusIcon,
  LayoutTemplateIcon,
  Redo2Icon,
  Share2Icon,
  Undo2Icon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AutoPlaceDialog } from "@/app/[locale]/cafe-planner/_components/auto-place-dialog";
import { CafeCanvas } from "@/app/[locale]/cafe-planner/_components/cafe-canvas";
import { ComfortReadout } from "@/app/[locale]/cafe-planner/_components/comfort-readout";
import { FurnitureLibrary } from "@/app/[locale]/cafe-planner/_components/furniture-library";
import {
  LayoutMenu,
  SaveState,
} from "@/app/[locale]/cafe-planner/_components/layout-menu";
import { NameDialog } from "@/app/[locale]/cafe-planner/_components/name-dialog";
import { PlacedPanel } from "@/app/[locale]/cafe-planner/_components/placed-panel";
import { PresetDialog } from "@/app/[locale]/cafe-planner/_components/preset-dialog";
import { RoomPanel } from "@/app/[locale]/cafe-planner/_components/room-panel";
import { SelectionBar } from "@/app/[locale]/cafe-planner/_components/selection-bar";
import { ShareDialog } from "@/app/[locale]/cafe-planner/_components/share-dialog";
import { ViewControls } from "@/app/[locale]/cafe-planner/_components/view-controls";
import { freeName } from "@/app/[locale]/cafe-planner/_lib/blank-layout";
import {
  useCafeData,
  useCafeName,
} from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import { roomPicture } from "@/app/[locale]/cafe-planner/_lib/room-picture";
import { useLayoutEditor } from "@/app/[locale]/cafe-planner/_lib/use-layout-editor";
import { usePlannerShortcuts } from "@/app/[locale]/cafe-planner/_lib/use-planner-shortcuts";
import { IconAction } from "@/components/common/icon-action";
import { PanelTab, PanelTabList } from "@/components/common/panel-tabs";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCafeLayoutSync, useCafeLayouts } from "@/hooks/use-cafe-layouts";
import { useStoredToggle } from "@/hooks/use-stored-toggle";
import type { AnalyticsEvents } from "@/lib/analytics/events";
import { track } from "@/lib/analytics/posthog.client";
import {
  type AutoPlaceOptions,
  autoPlace,
} from "@/lib/cafe-planner/auto-place";
import {
  type CafeLayout,
  type CafeRoom,
  canPlace,
  createKey,
  findFreeSpot,
  MAX_LAYOUT_PIECES,
  nudgeSpot,
  type PlacedPiece,
  presetLayout,
  rotateSpot,
  type Spot,
} from "@/lib/cafe-planner/layout";
import { layoutStore } from "@/lib/cafe-planner/layout-store";
import {
  type LayoutContent,
  MAX_LAYOUT_NAME_LENGTH,
  toPlacements,
} from "@/lib/cafe-planner/saved-layout";
import type { CafeScene } from "@/lib/cafe-planner/scene";
import type { CafePiece, CafePreset } from "@/lib/game-data/contract";

const GLOBAL_ONLY_KEY = "jbat_cafe_planner_global_only";
const MAX_NAMES_IN_TOAST = 5;

const PANEL_TABS = [
  "furniture",
  "placed",
  "room",
] as const;

type PlannerDialog =
  | "autoPlace"
  | "preset"
  | "rename"
  | "share"
  | "delete"
  | "removeAll";

type SecondaryAction = {
  icon: LucideIcon;
  label: string;
  onSelect: () => void;
};

type LayoutSource = Exclude<
  AnalyticsEvents["cafe_layout_created"]["source"],
  "shared"
>;

type PlacedToast = {
  id: string | number;
  /** The layout its undo button takes back. */
  layout: CafeLayout;
};

type PlannerEditorProps = {
  blank: LayoutContent;
};

export function PlannerEditor({ blank }: PlannerEditorProps) {
  const t = useTranslations();

  const { catalog, index } = useCafeData();

  const cafeName = useCafeName();

  const failedIds = useCafeLayoutSync();

  const { layouts, currentId, userId, storageFailed } = useCafeLayouts();

  const saved =
    layouts.find((layout) => layout.id === currentId) ?? layouts.at(0);

  const editor = useLayoutEditor({
    saved,
    blank,
  });

  const { layout, content, change, saveDetails } = editor;

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [dialog, setDialog] = useState<PlannerDialog | null>(null);

  const [globalOnly, setGlobalOnly] = useStoredToggle(GLOBAL_ONLY_KEY, false);

  const sceneRef = useRef<CafeScene>(null);
  const placedToast = useRef<PlacedToast>(null);

  const selected = layout.pieces.find(({ key }) => key === selectedKey);
  const selectedPiece = selected && index.get(selected.pieceId);

  const sceneCallbacks = useMemo(
    () => ({
      onSelect: setSelectedKey,
      onMove: (key: string, spot: Spot) =>
        change((current) => {
          const moved = current.pieces.find((placed) => placed.key === key);
          const piece = moved && index.get(moved.pieceId);

          // The room may have changed while the piece was held
          if (!piece || !canPlace(current.pieces, index, piece, spot, key)) {
            return current;
          }

          return {
            ...current,
            pieces: current.pieces.map((placed) =>
              placed === moved
                ? {
                    ...placed,
                    ...spot,
                  }
                : placed,
            ),
          };
        }),
    }),
    [
      change,
      index,
    ],
  );

  useEffect(() => {
    if (storageFailed) {
      toast.error(t("tools.cafePlanner.saving.storageFull"));
    }
  }, [
    storageFailed,
    t,
  ]);

  // Its undo button would take back a later change
  useEffect(() => {
    if (placedToast.current && placedToast.current.layout !== layout) {
      toast.dismiss(placedToast.current.id);
      placedToast.current = null;
    }
  }, [
    layout,
  ]);

  function dialogProps(name: PlannerDialog) {
    return {
      open: dialog === name,
      onOpenChange: (open: boolean) => setDialog(open ? name : null),
    };
  }

  function place(piece: CafePiece, at?: Spot, near?: Spot) {
    if (layout.pieces.length >= MAX_LAYOUT_PIECES) {
      toast.error(
        t("tools.cafePlanner.toasts.tooMany", {
          count: MAX_LAYOUT_PIECES,
        }),
      );

      return;
    }

    const spot =
      at && canPlace(layout.pieces, index, piece, at)
        ? at
        : findFreeSpot(layout.pieces, index, piece, at ?? near);

    if (!spot) {
      toast.error(
        t("tools.cafePlanner.toasts.noRoom", {
          name: cafeName(piece),
        }),
      );

      return;
    }

    const placed: PlacedPiece = {
      ...spot,
      key: createKey(),
      pieceId: piece.id,
    };

    change((current) => ({
      ...current,
      pieces: [
        ...current.pieces,
        placed,
      ],
    }));

    setSelectedKey(placed.key);
  }

  function remove(keys: string[]) {
    change((current) => ({
      ...current,
      pieces: current.pieces.filter(({ key }) => !keys.includes(key)),
    }));

    setSelectedKey(null);
  }

  function rotate() {
    if (!selected || !selectedPiece || selectedPiece.kind === "wall") {
      return;
    }

    // A quarter turn may not fit where a half turn does
    const spot = [
      1,
      2,
      3,
    ]
      .map((quarterTurns) => rotateSpot(selectedPiece, selected, quarterTurns))
      .find((turned) =>
        canPlace(layout.pieces, index, selectedPiece, turned, selected.key),
      );

    if (!spot) {
      toast.error(t("tools.cafePlanner.toasts.cantRotate"));

      return;
    }

    sceneCallbacks.onMove(selected.key, spot);
  }

  function duplicate() {
    if (selected && selectedPiece) {
      place(selectedPiece, undefined, selected);
    }
  }

  function nudge(right: number, up: number) {
    if (!selected || !selectedPiece) {
      return;
    }

    const spot = nudgeSpot(selectedPiece, selected, right, up);

    if (canPlace(layout.pieces, index, selectedPiece, spot, selected.key)) {
      sceneCallbacks.onMove(selected.key, spot);
    }
  }

  function changeRoom(room: Partial<CafeRoom>) {
    change((current) => ({
      ...current,
      room: {
        ...current.room,
        ...room,
      },
    }));
  }

  function create(next: LayoutContent, source: LayoutSource) {
    const names = layouts.map(({ name }) => name);

    layoutStore.save(createKey(), {
      ...next,
      visibility: "private",
      name: freeName(next.name.slice(0, MAX_LAYOUT_NAME_LENGTH - 4), names),
    });

    setSelectedKey(null);

    track("cafe_layout_created", {
      source,
      piece_count: next.pieces.length,
    });
  }

  function createFromPreset(preset: CafePreset) {
    const next = presetLayout(preset);

    create(
      {
        ...blank,
        name: cafeName(preset),
        room: next.room,
        pieces: toPlacements(next),
      },
      "preset",
    );

    setDialog(null);
  }

  function deleteLayout() {
    if (saved) {
      layoutStore.remove(saved.id);
      setSelectedKey(null);
      track("cafe_layout_deleted");
    }
  }

  function runAutoPlace(options: AutoPlaceOptions) {
    const result = autoPlace(layout, catalog, index, options);

    change(() => result.layout);
    setSelectedKey(null);
    setDialog(null);

    const missed = result.shortages.flatMap(({ pieceId, copies, placed }) => {
      const piece = index.get(pieceId);

      if (!piece) {
        return [];
      }

      const name = cafeName(piece);

      return copies === 1
        ? name
        : t("tools.cafePlanner.autoPlace.missedCopies", {
            name,
            placed,
            copies,
          });
    });

    const toastId = toast.success(
      t("tools.cafePlanner.autoPlace.placed", {
        count: result.placedCount,
      }),
      {
        description:
          missed.length > 0
            ? t("tools.cafePlanner.autoPlace.missed", {
                names: missed.slice(0, MAX_NAMES_IN_TOAST).join(", "),
                more: Math.max(0, missed.length - MAX_NAMES_IN_TOAST),
              })
            : undefined,
        action: {
          label: t("tools.cafePlanner.undo"),
          onClick: editor.undo,
        },
      },
    );

    placedToast.current = {
      id: toastId,
      layout: result.layout,
    };

    track("cafe_auto_placed", {
      picked_count: options.picks.length,
      max_copies: Math.max(0, ...options.picks.map(({ copies }) => copies)),
      missed_count: missed.length,
      placed_count: result.placedCount,
      keep_placed: options.keepPlaced,
      fill_comfort: options.fillComfort,
      global_only: options.globalOnly,
    });
  }

  async function copyPicture() {
    const room = sceneRef.current?.capture();

    if (!room) {
      return;
    }

    const background =
      index.get(layout.room.background ?? 0)?.models.main ?? null;

    try {
      // Safari wants the item created during the click, with the data to come
      await navigator.clipboard.write([
        new ClipboardItem({
          "image/png": roomPicture(room, background),
        }),
      ]);
    } catch (error) {
      console.error("Failed to copy the cafe picture", error);
      toast.error(t("tools.cafePlanner.toasts.pictureFailed"));

      return;
    }

    toast.success(t("tools.cafePlanner.toasts.pictureCopied"));
    track("cafe_picture_copied");
  }

  const secondaryActions: SecondaryAction[] = [
    {
      icon: CameraIcon,
      label: t("tools.cafePlanner.picture"),
      onSelect: copyPicture,
    },
    {
      icon: Share2Icon,
      label: t("tools.cafePlanner.share.title"),
      onSelect: () => setDialog("share"),
    },
  ];

  usePlannerShortcuts(
    {
      undo: editor.undo,
      redo: editor.redo,
      rotate,
      duplicate,
      remove: () => {
        if (selectedKey) {
          remove([
            selectedKey,
          ]);
        }
      },
      deselect: () => setSelectedKey(null),
      nudge,
    },
    selected !== undefined,
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <h1 className="sr-only">{t("tools.cafePlanner.title")}</h1>

      <div className="flex items-center gap-1 border-b px-2 py-1.5">
        <LayoutMenu
          name={content.name}
          layouts={layouts}
          saved={saved}
          signedIn={userId !== null}
          onOpen={(id) => {
            layoutStore.open(id);
            setSelectedKey(null);
          }}
          onCreate={() => create(blank, "blank")}
          onChoosePreset={() => setDialog("preset")}
          onDuplicate={() => create(content, "duplicate")}
          onRename={() => setDialog("rename")}
          onDelete={() => setDialog("delete")}
          onMoveToAccount={() => layoutStore.moveToAccount()}
        />

        <SaveState
          saved={saved}
          failed={saved !== undefined && failedIds.has(saved.id)}
          storageFailed={storageFailed}
        />

        <div className="ml-auto flex shrink-0 items-center">
          <IconAction
            icon={Undo2Icon}
            label={t("tools.cafePlanner.undo")}
            shortcut="Ctrl+Z"
            disabled={!editor.canUndo}
            onClick={editor.undo}
          />

          <IconAction
            icon={Redo2Icon}
            label={t("tools.cafePlanner.redo")}
            shortcut="Ctrl+Y"
            disabled={!editor.canRedo}
            onClick={editor.redo}
          />

          <div className="flex items-center max-sm:hidden">
            {secondaryActions.map(({ icon, label, onSelect }) => (
              <IconAction
                key={label}
                icon={icon}
                label={label}
                onClick={onSelect}
              />
            ))}
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label={t("tools.cafePlanner.more")}
                className="sm:hidden pointer-coarse:size-10"
              >
                <EllipsisIcon />
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end">
              {secondaryActions.map(({ icon: Icon, label, onSelect }) => (
                <DropdownMenuItem key={label} onSelect={onSelect}>
                  <Icon />
                  {label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            size="sm"
            className="ml-1 pointer-coarse:h-10 sm:ml-2"
            onClick={() => setDialog("autoPlace")}
          >
            <Grid2x2PlusIcon className="max-sm:hidden" />
            {t("tools.cafePlanner.autoPlace.title")}
          </Button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 max-lg:portrait:flex-col">
        <div className="relative min-h-0 min-w-0 flex-1">
          <CafeCanvas
            sceneRef={sceneRef}
            layout={layout}
            selectedKey={selected?.key ?? null}
            callbacks={sceneCallbacks}
          />

          {selectedPiece && (
            <div className="pointer-events-none absolute inset-x-3 top-3 flex justify-center">
              <SelectionBar
                piece={selectedPiece}
                onRotate={rotate}
                onDuplicate={duplicate}
                onRemove={() =>
                  remove([
                    selected.key,
                  ])
                }
                onClose={() => setSelectedKey(null)}
              />
            </div>
          )}

          {layout.pieces.length === 0 && (
            <div className="pointer-events-none absolute inset-x-3 top-3 flex justify-center">
              <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-lg bg-background/95 py-1 pr-1 pl-3 text-sm shadow-md">
                <span>{t("tools.cafePlanner.start.hint")}</span>

                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setDialog("preset")}
                >
                  <LayoutTemplateIcon />
                  {t("tools.cafePlanner.start.preset")}
                </Button>
              </div>
            </div>
          )}

          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-end justify-between gap-2 *:pointer-events-auto">
            <ComfortReadout layout={layout} />
            <ViewControls sceneRef={sceneRef} />
          </div>
        </div>

        <TabsPrimitive.Root
          defaultValue={PANEL_TABS[0]}
          className="flex min-h-0 w-72 flex-col border-l xl:w-88 max-lg:portrait:h-[45%] max-lg:portrait:w-full max-lg:portrait:border-t max-lg:portrait:border-l-0"
        >
          <PanelTabList centered label={t("tools.cafePlanner.panel.label")}>
            {PANEL_TABS.map((tab) => (
              <PanelTab key={tab} value={tab}>
                {t(`tools.cafePlanner.panel.${tab}`)}

                {tab === "placed" && layout.pieces.length > 0 && (
                  <span className="text-xs text-muted-foreground">
                    {layout.pieces.length}
                  </span>
                )}
              </PanelTab>
            ))}
          </PanelTabList>

          <TabsPrimitive.Content
            value="furniture"
            className="flex min-h-0 flex-1 flex-col outline-none data-[state=inactive]:hidden"
            forceMount
          >
            <FurnitureLibrary
              sceneRef={sceneRef}
              placed={layout.pieces}
              globalOnly={globalOnly}
              onGlobalOnlyChange={setGlobalOnly}
              onPlace={place}
            />
          </TabsPrimitive.Content>

          <TabsPrimitive.Content
            value="placed"
            className="flex min-h-0 flex-1 flex-col outline-none"
          >
            <PlacedPanel
              placed={layout.pieces}
              selectedKey={selectedKey}
              onSelect={setSelectedKey}
              onRemove={remove}
              onRemoveAll={() => setDialog("removeAll")}
            />
          </TabsPrimitive.Content>

          <TabsPrimitive.Content
            value="room"
            className="flex min-h-0 flex-1 flex-col outline-none"
          >
            <RoomPanel
              room={layout.room}
              globalOnly={globalOnly}
              onChange={changeRoom}
            />
          </TabsPrimitive.Content>
        </TabsPrimitive.Root>
      </div>

      <AutoPlaceDialog
        {...dialogProps("autoPlace")}
        globalOnly={globalOnly}
        onGlobalOnlyChange={setGlobalOnly}
        onSubmit={runAutoPlace}
      />

      <PresetDialog {...dialogProps("preset")} onSelect={createFromPreset} />

      <NameDialog
        {...dialogProps("rename")}
        name={content.name}
        onSubmit={(name) =>
          saveDetails({
            name,
          })
        }
      />

      <ShareDialog
        {...dialogProps("share")}
        saved={saved}
        signedIn={userId !== null}
        onChange={saveDetails}
        onMoveToAccount={() => layoutStore.moveToAccount(saved?.id)}
      />

      <ConfirmDialog
        {...dialogProps("delete")}
        title={t("tools.cafePlanner.layouts.deleteTitle", {
          name: content.name,
        })}
        description={t(
          saved?.owner
            ? "tools.cafePlanner.layouts.deleteDescription"
            : "tools.cafePlanner.layouts.deleteDeviceDescription",
        )}
        confirmText={t("tools.cafePlanner.layouts.delete")}
        confirmVariant="destructive"
        onConfirm={deleteLayout}
      />

      <ConfirmDialog
        {...dialogProps("removeAll")}
        title={t("tools.cafePlanner.placed.clearTitle")}
        description={t("tools.cafePlanner.placed.clearDescription")}
        confirmText={t("tools.cafePlanner.placed.clear")}
        confirmVariant="destructive"
        onConfirm={() => remove(layout.pieces.map(({ key }) => key))}
      />
    </div>
  );
}
