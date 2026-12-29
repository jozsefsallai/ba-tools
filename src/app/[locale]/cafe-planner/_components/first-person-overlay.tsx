"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useState } from "react";
import { useCafeStudents } from "@/app/[locale]/cafe-planner/_lib/cafe-data";
import { Button } from "@/components/ui/button";
import type { Reach } from "@/lib/cafe-planner/first-person";
import { STICK_RADIUS_PX, type Stick } from "@/lib/cafe-planner/stick";

const HINT_MS = 10_000;

type FirstPersonOverlayProps = {
  stick: Stick | null;
  reach: Reach | null;
  carried: number | null;
  isNoclip: boolean;
  onHeadpat: () => void;
  onCarry: () => void;
};

type ControlsHintProps = {
  isNoclip: boolean;
};

type ActionButtonProps = {
  shortcut: string;
  onClick: () => void;
  disabled?: boolean;
  variant?: "default" | "secondary";
  children: ReactNode;
};

type StickOverlayProps = {
  stick: Stick;
};

function ActionButton({
  shortcut,
  onClick,
  disabled,
  variant,
  children,
}: ActionButtonProps) {
  return (
    <Button
      className="shadow-md pointer-coarse:h-12 pointer-coarse:px-6"
      variant={variant}
      disabled={disabled}
      onClick={onClick}
    >
      {children}

      <kbd className="rounded-sm border border-current/40 px-1 font-sans text-xs pointer-coarse:hidden">
        {shortcut}
      </kbd>
    </Button>
  );
}

function StickOverlay({ stick }: StickOverlayProps) {
  const { x, y, pushX, pushY } = stick;

  return (
    <div
      className="absolute -translate-1/2 rounded-full border-2 border-white/70 bg-black/20"
      style={{
        left: x,
        top: y,
        width: STICK_RADIUS_PX * 2,
        height: STICK_RADIUS_PX * 2,
      }}
    >
      <div
        className="absolute top-1/2 left-1/2 size-10 rounded-full bg-white/80 shadow-sm"
        style={{
          transform: `translate(-50%, -50%) translate(${pushX * STICK_RADIUS_PX}px, ${pushY * STICK_RADIUS_PX}px)`,
        }}
      />
    </div>
  );
}

function ControlsHint({ isNoclip }: ControlsHintProps) {
  const t = useTranslations();

  const [isShown, setIsShown] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsShown(false), HINT_MS);

    return () => window.clearTimeout(timer);
  }, []);

  if (!isShown) {
    return null;
  }

  return (
    <p className="absolute inset-x-3 top-3 mx-auto w-fit max-w-md rounded-lg bg-background/95 px-3 py-2 text-center text-sm text-balance shadow-md">
      <span className="pointer-coarse:hidden">
        {isNoclip
          ? t("tools.cafePlanner.firstPerson.noclipMouseHint")
          : t("tools.cafePlanner.firstPerson.mouseHint")}
      </span>

      <span className="pointer-fine:hidden">
        {isNoclip
          ? t("tools.cafePlanner.firstPerson.noclipTouchHint")
          : t("tools.cafePlanner.firstPerson.touchHint")}
      </span>
    </p>
  );
}

export function FirstPersonOverlay({
  stick,
  reach,
  carried,
  isNoclip,
  onHeadpat,
  onCarry,
}: FirstPersonOverlayProps) {
  const t = useTranslations();

  const students = useCafeStudents();
  const student = reach && students.get(reach.characterId);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <ControlsHint key={String(isNoclip)} isNoclip={isNoclip} />

      {stick && <StickOverlay stick={stick} />}

      <div className="absolute inset-x-3 bottom-20 flex flex-wrap justify-center gap-2 *:pointer-events-auto">
        {reach && (
          <>
            <ActionButton
              shortcut="E"
              disabled={!reach.canBePatted}
              onClick={onHeadpat}
            >
              {student
                ? t("tools.cafePlanner.firstPerson.pat", {
                    name: student.name,
                  })
                : t("tools.cafePlanner.firstPerson.patAnyone")}
            </ActionButton>

            <ActionButton shortcut="F" variant="secondary" onClick={onCarry}>
              {t("tools.cafePlanner.firstPerson.pickUp")}
            </ActionButton>
          </>
        )}

        {carried !== null && (
          <ActionButton shortcut="F" onClick={onCarry}>
            {t("tools.cafePlanner.firstPerson.putDown")}
          </ActionButton>
        )}
      </div>
    </div>
  );
}
