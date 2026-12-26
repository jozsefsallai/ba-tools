"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { type ReactNode, useId } from "react";
import {
  BUILD_LIMITS,
  hasBondGearOnServer,
  type RosterItem,
  starsText,
} from "@/app/[locale]/rosters/(own)/_lib/roster-items";
import { useBuildLabels } from "@/app/[locale]/rosters/(own)/_lib/use-build-labels";
import bondImage from "@/assets/images/bond.png";
import { ClampedNumberInput } from "@/components/common/clamped-number-input";
import { StarLevelInput } from "@/components/common/star-level-input";
import type { NumericField, ScannedField } from "@/lib/roster-scan/types";
import type { GameServer } from "@/lib/types";
import { cn } from "@/lib/utils";

const NO_FIELDS: ScannedField[] = [];

const SKILL_FIELDS: NumericField[] = [
  "ex",
  "basic",
  "enhanced",
  "sub",
];

const EQUIPMENT_FIELDS: NumericField[] = [
  "equipmentSlot1",
  "equipmentSlot2",
  "equipmentSlot3",
];

const TALENT_FIELDS: NumericField[] = [
  "hpLevel",
  "attackLevel",
  "healLevel",
];

export type BuildSection = "profile" | "skills" | "equipment" | "talents";

type RosterBuildFieldsProps = {
  item: RosterItem;
  gameServer: GameServer;
  before?: RosterItem | null;
  doubtful?: ScannedField[];
  evidence?: Partial<Record<BuildSection, ReactNode>>;
  onChange: (changes: Partial<RosterItem>) => void;
};

type NumberFieldProps = Pick<
  RosterBuildFieldsProps,
  "item" | "before" | "onChange"
> & {
  field: NumericField;
  icon?: ReactNode;
  doubtful: boolean;
};

type FieldGroupProps = {
  title: string;
  evidence: ReactNode;
  children: ReactNode;
};

type StarFieldProps = Pick<
  RosterBuildFieldsProps,
  "item" | "before" | "onChange"
> & {
  doubtful: boolean;
};

function BeforeNote({ value }: { value: number | string }) {
  const t = useTranslations();

  return (
    <span className="text-center text-xs text-sky-700 tabular-nums dark:text-sky-400">
      {t("tools.roster.panel.before", {
        value,
      })}
    </span>
  );
}

function NumberField({
  field,
  icon,
  item,
  before,
  doubtful,
  onChange,
}: NumberFieldProps) {
  const labelOf = useBuildLabels();

  const id = useId();

  const label = labelOf(field, item.student);
  const changed = before ? before[field] !== item[field] : false;

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label
        htmlFor={id}
        title={label}
        className="text-muted-foreground flex items-center gap-1 text-xs"
      >
        {icon}
        <span className="truncate">{label}</span>
      </label>

      <ClampedNumberInput
        {...BUILD_LIMITS[field]}
        id={id}
        value={item[field]}
        className={cn(
          "no-arrows px-1 text-center tabular-nums",
          changed && "border-sky-500 font-semibold dark:border-sky-500",
          doubtful &&
            "border-amber-500 ring-1 ring-amber-500 dark:border-amber-500",
        )}
        onValueChange={(value) =>
          onChange({
            [field]: value,
          })
        }
      />

      {before && changed && <BeforeNote value={before[field]} />}
    </div>
  );
}

function FieldGroup({ title, evidence, children }: FieldGroupProps) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-semibold">{title}</legend>

      {evidence}

      <div className="grid grid-cols-4 gap-2">{children}</div>
    </fieldset>
  );
}

function StarField({ item, before, doubtful, onChange }: StarFieldProps) {
  const t = useTranslations();

  const changed =
    before &&
    (before.starLevel !== item.starLevel || before.ueLevel !== item.ueLevel);

  return (
    <fieldset className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <legend className="sr-only">
        {t("tools.roster.rosterItemEditor.star")}
      </legend>

      <StarLevelInput
        value={{
          starLevel: item.starLevel,
          ueLevel: item.ueLevel ?? undefined,
        }}
        // Pressing the current star again would clear it, but a student always has one
        onValueChanged={({ starLevel, ueLevel }) => {
          if (starLevel) {
            onChange({
              starLevel,
              ueLevel: ueLevel ?? null,
            });
          }
        }}
        imageClassName="size-6"
        className={cn(
          "-mx-1 w-fit flex-nowrap rounded-md p-1",
          doubtful && "ring-1 ring-amber-500",
        )}
      />

      {changed && <BeforeNote value={starsText(before)} />}
    </fieldset>
  );
}

export function RosterBuildFields({
  item,
  gameServer,
  before = null,
  doubtful = NO_FIELDS,
  evidence,
  onChange,
}: RosterBuildFieldsProps) {
  const t = useTranslations();

  const hasBondGear =
    hasBondGearOnServer(item.student, gameServer) || item.equipmentSlot4 > 0;

  function numberField(field: NumericField, icon?: ReactNode) {
    return (
      <NumberField
        key={field}
        field={field}
        icon={icon}
        item={item}
        before={before}
        doubtful={doubtful.includes(field)}
        onChange={onChange}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {evidence?.profile}

      <StarField
        item={item}
        before={before}
        doubtful={
          doubtful.includes("starLevel") || doubtful.includes("ueLevel")
        }
        onChange={onChange}
      />

      <div className="grid grid-cols-2 gap-2">
        {numberField("level")}

        {numberField(
          "relationshipRank",
          <Image src={bondImage} alt="" className="size-3.5" />,
        )}
      </div>

      <FieldGroup
        title={t("tools.roster.rosterItemEditor.skills")}
        evidence={evidence?.skills}
      >
        {SKILL_FIELDS.map((field) => numberField(field))}
      </FieldGroup>

      <FieldGroup
        title={t("tools.roster.rosterItemEditor.equipment")}
        evidence={evidence?.equipment}
      >
        {EQUIPMENT_FIELDS.map((field) => numberField(field))}
        {hasBondGear && numberField("equipmentSlot4")}
      </FieldGroup>

      <FieldGroup
        title={t("tools.roster.rosterItemEditor.talent")}
        evidence={evidence?.talents}
      >
        {TALENT_FIELDS.map((field) => numberField(field))}
      </FieldGroup>
    </div>
  );
}
