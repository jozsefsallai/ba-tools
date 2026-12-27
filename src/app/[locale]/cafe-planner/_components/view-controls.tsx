"use client";

import { MaximizeIcon, MinusIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { type RefObject, useState } from "react";
import { ChoiceToggle } from "@/components/common/choice-toggle";
import { IconAction } from "@/components/common/icon-action";
import type { CafeScene, CafeView } from "@/lib/cafe-planner/scene";

const ZOOM_STEP = 1.3;

// The smallest screens only have room for the rest, and pinching zooms as well
const ZOOM_BUTTON_CLASS = "short:hidden max-[380px]:hidden";

type ViewControlsProps = {
  sceneRef: RefObject<CafeScene | null>;
};

export function ViewControls({ sceneRef }: ViewControlsProps) {
  const t = useTranslations();

  const [view, setView] = useState<CafeView>("angled");

  function changeView(next: CafeView) {
    setView(next);
    sceneRef.current?.setView(next);
  }

  return (
    <div className="flex items-center gap-1 rounded-lg bg-background/90 p-1 shadow-sm">
      <ChoiceToggle
        label={t("tools.cafePlanner.view.angle")}
        value={view}
        options={[
          {
            value: "angled",
            label: t("tools.cafePlanner.view.angled"),
          },
          {
            value: "top",
            label: t("tools.cafePlanner.view.top"),
          },
        ]}
        onChange={changeView}
      />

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
    </div>
  );
}
