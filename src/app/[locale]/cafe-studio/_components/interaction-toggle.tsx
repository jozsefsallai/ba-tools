"use client";

import { UserRoundCheckIcon, UserRoundXIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { IconAction } from "@/components/common/icon-action";

type InteractionToggleProps = {
  isOn: boolean;
  shortcut?: string;
  onToggle: () => void;
};

export function InteractionToggle({
  isOn,
  shortcut,
  onToggle,
}: InteractionToggleProps) {
  const t = useTranslations();

  return (
    <IconAction
      icon={isOn ? UserRoundCheckIcon : UserRoundXIcon}
      label={t(
        isOn
          ? "tools.cafePlanner.interaction.turnOff"
          : "tools.cafePlanner.interaction.turnOn",
      )}
      shortcut={shortcut}
      className={isOn ? undefined : "text-muted-foreground"}
      onClick={onToggle}
    />
  );
}
