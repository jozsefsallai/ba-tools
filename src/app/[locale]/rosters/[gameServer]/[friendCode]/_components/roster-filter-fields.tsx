"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import {
  NUMBER_FILTERS,
  type RosterFilters,
} from "@/app/[locale]/rosters/[gameServer]/[friendCode]/_lib/roster-filters";
import { ClampedNumberInput } from "@/components/common/clamped-number-input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { STAR_LEVELS, UE_LEVELS } from "@/lib/types";

const ANY = "any";

type RosterFilterFieldsProps = {
  id: string;
  filters: RosterFilters;
  onChange: (changes: Partial<RosterFilters>) => void;
};

type LevelSelectProps<T extends number> = {
  label: string;
  levels: readonly T[];
  value: T | undefined;
  onChange: (value: T | undefined) => void;
};

type NumberFieldProps = {
  label: string;
  max: number;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
};

function LevelSelect<T extends number>({
  label,
  levels,
  value,
  onChange,
}: LevelSelectProps<T>) {
  const t = useTranslations();

  const id = useId();

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>

      <Select
        value={value?.toString() ?? ANY}
        onValueChange={(selected) =>
          onChange(levels.find((level) => level.toString() === selected))
        }
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>

        <SelectContent>
          <SelectItem value={ANY}>{t("tools.roster.view.any")}</SelectItem>

          {levels.map((level) => (
            <SelectItem key={level} value={level.toString()}>
              {level}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function NumberField({ label, max, value, onChange }: NumberFieldProps) {
  const t = useTranslations();

  const id = useId();

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>

      <ClampedNumberInput
        id={id}
        min={0}
        max={max}
        emptyValue={0}
        value={value}
        placeholder={t("tools.roster.view.any")}
        onValueChange={(number) => onChange(number || undefined)}
      />
    </div>
  );
}

export function RosterFilterFields({
  id,
  filters,
  onChange,
}: RosterFilterFieldsProps) {
  const t = useTranslations();

  return (
    <div id={id} className="@container rounded-lg border p-3">
      <div className="grid grid-cols-2 items-end gap-3 @lg:grid-cols-4 @5xl:grid-cols-6">
        <LevelSelect
          label={t("tools.roster.view.minStarLevel")}
          levels={STAR_LEVELS}
          value={filters.minStarLevel}
          onChange={(minStarLevel) =>
            onChange({
              minStarLevel,
            })
          }
        />

        <LevelSelect
          label={t("tools.roster.view.minUELevel")}
          levels={UE_LEVELS}
          value={filters.minUELevel}
          onChange={(minUELevel) =>
            onChange({
              minUELevel,
            })
          }
        />

        {NUMBER_FILTERS.map(({ filter, max }) => (
          <NumberField
            key={filter}
            label={t(`tools.roster.view.${filter}`)}
            max={max}
            value={filters[filter]}
            onChange={(value) =>
              onChange({
                [filter]: value,
              })
            }
          />
        ))}
      </div>
    </div>
  );
}
