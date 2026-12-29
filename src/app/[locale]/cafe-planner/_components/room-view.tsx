"use client";

import { type ReactNode, type RefObject, useMemo, useState } from "react";
import { CafeCanvas } from "@/app/[locale]/cafe-planner/_components/cafe-canvas";
import { ComfortReadout } from "@/app/[locale]/cafe-planner/_components/comfort-readout";
import { FirstPersonOverlay } from "@/app/[locale]/cafe-planner/_components/first-person-overlay";
import { ViewControls } from "@/app/[locale]/cafe-planner/_components/view-controls";
import type {
  FirstPersonCallbacks,
  Reach,
} from "@/lib/cafe-planner/first-person";
import type {
  CafeScene,
  CafeSceneCallbacks,
  CafeSceneState,
  CafeView,
} from "@/lib/cafe-planner/scene";
import type { Stick } from "@/lib/cafe-planner/stick";

type RoomViewProps = CafeSceneState & {
  sceneRef: RefObject<CafeScene | null>;
  view: CafeView;
  onViewChange: (view: CafeView) => void;
  callbacks: Omit<CafeSceneCallbacks, keyof FirstPersonCallbacks>;
  children?: ReactNode;
};

export function RoomView({
  sceneRef,
  view,
  onViewChange,
  callbacks,
  children,
  ...state
}: RoomViewProps) {
  const [stick, setStick] = useState<Stick | null>(null);
  const [reach, setReach] = useState<Reach | null>(null);
  const [carried, setCarried] = useState<number | null>(null);
  const [isNoclip, setIsNoclip] = useState(false);

  const allCallbacks = useMemo(
    () => ({
      ...callbacks,
      onStick: setStick,
      onReach: setReach,
      onHold: setCarried,
      onNoclip: setIsNoclip,
    }),
    [
      callbacks,
    ],
  );

  const isFirstPerson = view === "first-person";

  return (
    <div className="relative min-h-0 min-w-0 flex-1">
      <CafeCanvas
        {...state}
        sceneRef={sceneRef}
        view={view}
        callbacks={allCallbacks}
      />

      {isFirstPerson && (
        <FirstPersonOverlay
          stick={stick}
          reach={reach}
          carried={carried}
          isNoclip={isNoclip}
          onHeadpat={() => sceneRef.current?.headpat()}
          onCarry={() => sceneRef.current?.toggleCarry()}
        />
      )}

      {children}

      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-end justify-between gap-2 *:pointer-events-auto">
        {isFirstPerson ? <span /> : <ComfortReadout layout={state.layout} />}

        <ViewControls
          sceneRef={sceneRef}
          view={view}
          isNoclip={isNoclip}
          onViewChange={onViewChange}
        />
      </div>
    </div>
  );
}
