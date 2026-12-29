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
import { FurnitureLibrary } from "@/app/[locale]/cafe-planner/_components/furniture-library";
import {
  LayoutMenu,
  SaveState,
} from "@/app/[locale]/cafe-planner/_components/layout-menu";
import { NameDialog } from "@/app/[locale]/cafe-planner/_components/name-dialog";
import { PlacedPanel } from "@/app/[locale]/cafe-planner/_components/placed-panel";
import { PresetDialog } from "@/app/[locale]/cafe-planner/_components/preset-dialog";
import { RoomPanel } from "@/app/[locale]/cafe-planner/_components/room-panel";
import { RoomView } from "@/app/[locale]/cafe-planner/_components/room-view";
import { SelectionBar } from "@/app/[locale]/cafe-planner/_components/selection-bar";
import { ShareDialog } from "@/app/[locale]/cafe-planner/_components/share-dialog";
import { StudentsPanel } from "@/app/[locale]/cafe-planner/_components/students-panel";
import { freeName } from "@/app/[locale]/cafe-planner/_lib/blank-layout";
import {
  useCafeData,
  useCafeName,
  usePresentIds,
  useVisitors,
} from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import { roomPicture } from "@/app/[locale]/cafe-planner/_lib/room-picture";
import { useLayoutEditor } from "@/app/[locale]/cafe-planner/_lib/use-layout-editor";
import { usePlannerShortcuts } from "@/app/[locale]/cafe-planner/_lib/use-planner-shortcuts";
import { useVisitTracking } from "@/app/[locale]/cafe-planner/_lib/use-visit-tracking";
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
import type { VisitActivity } from "@/lib/cafe-planner/cafe-visit";
import { isInteractive } from "@/lib/cafe-planner/interactions";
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
  contentOf,
  type LayoutContent,
  MAX_LAYOUT_NAME_LENGTH,
  toPlacements,
} from "@/lib/cafe-planner/saved-layout";
import type { CafeScene, CafeView } from "@/lib/cafe-planner/scene";
import type { CafePiece, CafePreset } from "@/lib/game-data/contract";
import { cn } from "@/lib/utils";

const GLOBAL_ONLY_KEY = "jbat_cafe_planner_global_only";
const MAX_NAMES_IN_TOAST = 5;

const PANEL_TABS = [
  "furniture",
  "placed",
  "room",
  "students",
] as const;

const NO_ACTIVITY: VisitActivity = new Map();

type PanelTabName = (typeof PANEL_TABS)[number];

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
  /** Shown instead of the layout's own students, and never saved. */
  guests: number[] | null;
  onGuestsChange: (characterIds: number[] | null) => void;
};

export function PlannerEditor({
  blank,
  guests,
  onGuestsChange,
}: PlannerEditorProps) {
  const t = useTranslations();

  const { catalog, index, students: placeable } = useCafeData();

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
  const [view, setView] = useState<CafeView>("angled");
  const [activity, setActivity] = useState(NO_ACTIVITY);

  const areGuests = guests !== null;

  const [chosenTab, setTab] = useState<PanelTabName>(
    areGuests ? "students" : "furniture",
  );

  const [globalOnly, setGlobalOnly] = useStoredToggle(GLOBAL_ONLY_KEY, false);

  const sceneRef = useRef<CafeScene>(null);
  const placedToast = useRef<PlacedToast>(null);

  const characterIds = usePresentIds(guests ?? content.characterIds);
  const visitors = useVisitors(characterIds);

  const tab =
    chosenTab === "students" && placeable === null ? "furniture" : chosenTab;

  const isVisit = tab === "students";

  const { trackView, trackHeadpat, trackPickUp } = useVisitTracking("planner");

  const selected = layout.pieces.find(({ key }) => key === selectedKey);
  const selectedPiece = selected && index.get(selected.pieceId);

  const sceneCallbacks = useMemo(
    () => ({
      onSelect: setSelectedKey,
      onActivity: setActivity,
      onHeadpat: trackHeadpat,
      onPickUp: trackPickUp,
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
      trackHeadpat,
      trackPickUp,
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

  function changeTab(next: PanelTabName) {
    setTab(next);

    if (next === "students") {
      setSelectedKey(null);
    } else if (view === "first-person") {
      setView("angled");
    }
  }

  function changeView(next: CafeView) {
    if (next === "first-person") {
      changeTab("students");
    }

    setView(next);
    trackView(next, visitors?.length ?? 0);
  }

  function changeStudents(next: number[]) {
    if (areGuests) {
      onGuestsChange(next);
    } else {
      saveDetails({
        characterIds: next,
      });
    }
  }

  function addStudent(
    characterId: number,
    source: AnalyticsEvents["cafe_student_added"]["source"],
  ) {
    const next = [
      ...characterIds,
      characterId,
    ];

    changeStudents(next);

    track("cafe_student_added", {
      source,
      student_count: next.length,
    });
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

  function toggleInteraction(pieceId: number) {
    change((current) => ({
      ...current,
      disabledInteractions: current.disabledInteractions.includes(pieceId)
        ? current.disabledInteractions.filter((id) => id !== pieceId)
        : [
            ...current.disabledInteractions,
            pieceId,
          ],
    }));

    track("cafe_interaction_toggled", {
      enabled: layout.disabledInteractions.includes(pieceId),
    });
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
      ...contentOf(next),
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

  const tabs = PANEL_TABS.filter(
    (name) => name !== "students" || placeable !== null,
  );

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
      toggleInteraction: () => {
        if (selectedPiece && isInteractive(selectedPiece)) {
          toggleInteraction(selectedPiece.id);
        }
      },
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
        <RoomView
          sceneRef={sceneRef}
          layout={layout}
          selectedKey={selected?.key ?? null}
          isEditable={!isVisit}
          students={isVisit ? visitors : null}
          view={view}
          onViewChange={changeView}
          callbacks={sceneCallbacks}
        >
          {selectedPiece && (
            <div className="pointer-events-none absolute inset-x-3 top-3 flex justify-center">
              <SelectionBar
                piece={selectedPiece}
                isInteractionOn={
                  !layout.disabledInteractions.includes(selectedPiece.id)
                }
                onToggleInteraction={() => toggleInteraction(selectedPiece.id)}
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

          {layout.pieces.length === 0 && !isVisit && (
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
        </RoomView>

        <TabsPrimitive.Root
          value={tab}
          className={cn(
            "flex min-h-0 w-80 flex-col border-l xl:w-88 max-lg:portrait:h-[45%] max-lg:portrait:w-full max-lg:portrait:border-t max-lg:portrait:border-l-0",
            view === "first-person" && "hidden",
          )}
          onValueChange={(next) => changeTab(next as PanelTabName)}
        >
          <PanelTabList centered label={t("tools.cafePlanner.panel.label")}>
            {tabs.map((name) => (
              <PanelTab key={name} value={name}>
                {t(`tools.cafePlanner.panel.${name}`)}

                {name === "placed" && layout.pieces.length > 0 && (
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
              disabledInteractions={layout.disabledInteractions}
              selectedKey={selectedKey}
              onSelect={setSelectedKey}
              onRemove={remove}
              onRemoveAll={() => setDialog("removeAll")}
              onToggleInteraction={toggleInteraction}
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

          <TabsPrimitive.Content
            value="students"
            className="flex min-h-0 flex-1 flex-col outline-none"
          >
            <StudentsPanel
              characterIds={characterIds}
              layout={layout}
              activity={activity}
              areGuests={areGuests}
              onAdd={addStudent}
              onRemove={(id) =>
                changeStudents(characterIds.filter((other) => other !== id))
              }
              onDismissGuests={() => onGuestsChange(null)}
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
