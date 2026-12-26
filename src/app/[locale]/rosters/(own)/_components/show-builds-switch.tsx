"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useStoredToggle } from "@/hooks/use-stored-toggle";

const STORAGE_KEY = "roster-show-builds";

type ShowBuildsSwitchProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
};

export function useShowBuilds() {
  return useStoredToggle(STORAGE_KEY, false);
}

export function ShowBuildsSwitch({ checked, onChange }: ShowBuildsSwitchProps) {
  const t = useTranslations();

  const id = useId();

  return (
    <div className="flex h-9 items-center gap-2 sm:ml-auto">
      <Switch id={id} checked={checked} onCheckedChange={onChange} />

      <Label htmlFor={id} className="font-normal">
        {t("tools.roster.panel.showBuilds")}
      </Label>
    </div>
  );
}
