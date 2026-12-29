"use client";

import { GhostIcon, MaximizeIcon, MinusIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { RefObject } from "react";
import { CafeMusic } from "@/app/[locale]/cafe-studio/_components/cafe-music";
import { GraphicsMenu } from "@/app/[locale]/cafe-studio/_components/graphics-menu";
import { useCafeData } from "@/app/[locale]/cafe-studio/_lib/cafe-data";
import { ChoiceToggle } from "@/components/common/choice-toggle";
import { IconAction } from "@/components/common/icon-action";
import type { GraphicsChoice } from "@/lib/cafe-studio/quality";
import type { CafeScene, CafeView } from "@/lib/cafe-studio/scene";

const ZOOM_STEP = 1.3;

// The smallest screens only have room for the rest, and pinching zooms as well
const ZOOM_BUTTON_CLASS = "short:hidden max-[440px]:hidden";

const VIEWS = [
  {
    value: "angled",
    label: "angled",
  },
  {
    value: "top",
    label: "top",
  },
  {
    value: "first-person",
    label: "firstPerson",
  },
] as const;

type ViewControlsProps = {
  sceneRef: RefObject<CafeScene | null>;
  view: CafeView;
  isNoclip: boolean;
  graphics: GraphicsChoice;
  onViewChange: (view: CafeView) => void;
  onGraphicsChange: (graphics: GraphicsChoice) => void;
};

export function ViewControls({
  sceneRef,
  view,
  isNoclip,
  graphics,
  onViewChange,
  onGraphicsChange,
}: ViewControlsProps) {
  const t = useTranslations();

  const { students } = useCafeData();

  const options = VIEWS.filter(
    ({ value }) => value !== "first-person" || students !== null,
  );

  function focusRoom(event: Event) {
    event.preventDefault();
    sceneRef.current?.focus();
  }

  return (
    <div className="flex items-center gap-1 rounded-lg bg-background/90 p-1 shadow-sm">
      <ChoiceToggle
        label={t("tools.cafePlanner.view.angle")}
        value={view}
        options={options.map(({ value, label }) => ({
          value,
          label: t(`tools.cafePlanner.view.${label}`),
        }))}
        onChange={onViewChange}
      />

      {view === "first-person" ? (
        // biome-ignore lint/a11y/noStaticElementInteractions: only keeps the focus on the room, so that the keys go on moving the camera
        <div
          className="flex items-center gap-1"
          onMouseDown={(event) => event.preventDefault()}
        >
          <IconAction
            icon={GhostIcon}
            label={t("tools.cafePlanner.firstPerson.noclip")}
            shortcut="V"
            aria-pressed={isNoclip}
            className="aria-pressed:bg-accent aria-pressed:text-accent-foreground"
            onClick={() => sceneRef.current?.toggleNoclip()}
          />

          <CafeMusic />
        </div>
      ) : (
        <>
          <IconAction
            icon={MinusIcon}
            label={t("tools.cafePlanner.view.zoomOut")}
            className={ZOOM_BUTTON_CLASS}
            onClick={() => sceneRef.current?.zoom(ZOOM_STEP)}
          />

          <IconAction
            icon={PlusIcon}
            label={t("tools.cafePlanner.view.zoomIn")}
            className={ZOOM_BUTTON_CLASS}
            onClick={() => sceneRef.current?.zoom(1 / ZOOM_STEP)}
          />

          <IconAction
            icon={MaximizeIcon}
            label={t("tools.cafePlanner.view.fit")}
            onClick={() => sceneRef.current?.resetView()}
          />
        </>
      )}

      <GraphicsMenu
        value={graphics}
        onChange={onGraphicsChange}
        onCloseAutoFocus={view === "first-person" ? focusRoom : undefined}
      />
    </div>
  );
}
