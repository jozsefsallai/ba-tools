"use client";

import { Volume1Icon, Volume2Icon, VolumeXIcon } from "lucide-react";
import { type PointerEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

type VolumeControlProps = {
  /** From 0 (muted) to 1. */
  volume: number;
  onVolumeChange: (volume: number) => void;
  onVolumeCommit: (volume: number) => void;
  onToggleMuted: () => void;
  muteLabel: string;
  sliderLabel: string;
  className?: string;
};

function getVolumeIcon(volume: number) {
  if (volume === 0) {
    return VolumeXIcon;
  }

  return volume < 0.5 ? Volume1Icon : Volume2Icon;
}

// The slider focuses its thumb when dragged, which would keep it expanded
// after the pointer has left.
function releaseFocus(event: PointerEvent<HTMLElement>) {
  const focused = document.activeElement;

  if (focused instanceof HTMLElement && event.currentTarget.contains(focused)) {
    focused.blur();
  }
}

/**
 * A mute button that expands into a slider on hover or keyboard focus. Touch
 * screens only get the button, since phones have volume keys.
 */
export function VolumeControl({
  volume,
  onVolumeChange,
  onVolumeCommit,
  onToggleMuted,
  muteLabel,
  sliderLabel,
  className,
}: VolumeControlProps) {
  const [dragging, setDragging] = useState(false);

  const Icon = getVolumeIcon(volume);

  function endDrag(event: PointerEvent<HTMLElement>) {
    setDragging(false);
    releaseFocus(event);
  }

  return (
    <div
      className={cn(
        "group/volume bg-background dark:border-input flex h-8 items-center rounded-full border shadow-xs",
        className,
      )}
    >
      <div
        className={cn(
          "w-0 overflow-hidden opacity-0 transition-[width,opacity]",
          "group-hover/volume:w-28 group-hover/volume:opacity-100",
          "group-has-[:focus-visible]/volume:w-28 group-has-[:focus-visible]/volume:opacity-100",
          // The pointer may leave the control during a drag.
          dragging && "w-28 opacity-100",
        )}
      >
        <div className="flex h-7.5 w-28 items-center pr-1 pl-3">
          <Slider
            min={0}
            max={100}
            step={5}
            value={[
              Math.round(volume * 100),
            ]}
            onValueChange={([value]) => onVolumeChange(value / 100)}
            onValueCommit={([value]) => onVolumeCommit(value / 100)}
            onPointerDown={() => setDragging(true)}
            onLostPointerCapture={endDrag}
            aria-label={sliderLabel}
            className="[&_[data-slot=slider-range]]:bg-foreground [&_[data-slot=slider-thumb]]:border-foreground [&_[data-slot=slider-track]]:bg-foreground/25"
          />
        </div>
      </div>

      <Button
        variant="ghost"
        size="icon-sm"
        className="size-7.5 rounded-full"
        onClick={onToggleMuted}
        title={muteLabel}
      >
        <Icon />

        <span className="sr-only">{muteLabel}</span>
      </Button>
    </div>
  );
}
