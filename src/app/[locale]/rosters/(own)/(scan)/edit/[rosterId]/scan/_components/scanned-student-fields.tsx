"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import {
  hasBondGearOnServer,
  type RosterItem,
} from "@/app/[locale]/rosters/(own)/_components/roster-item-editor";
import type { ScannedStudent } from "@/app/[locale]/rosters/(own)/(scan)/edit/[rosterId]/scan/_lib/scanned-students";
import bondImage from "@/assets/images/bond.png";
import { ClampedNumberInput } from "@/components/common/clamped-number-input";
import { StudentStar } from "@/components/common/student-star";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import type { NumericField, ScannedField } from "@/lib/roster-scan/types";
import {
  type GameServer,
  STAR_LEVELS,
  type StarLevel,
  UE_LEVELS,
  type UELevel,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const FIELD_LIMITS: Record<NumericField, FieldLimits> = {
  level: {
    min: 1,
    max: 90,
  },
  relationshipRank: {
    min: 1,
    max: 100,
  },
  ex: {
    min: 1,
    max: 5,
  },
  basic: {
    min: 1,
    max: 10,
  },
  enhanced: {
    min: 1,
    max: 10,
  },
  sub: {
    min: 1,
    max: 10,
  },
  equipmentSlot1: {
    min: 0,
    max: 10,
  },
  equipmentSlot2: {
    min: 0,
    max: 10,
  },
  equipmentSlot3: {
    min: 0,
    max: 10,
  },
  equipmentSlot4: {
    min: 0,
    max: 2,
  },
  attackLevel: {
    min: 0,
    max: 25,
  },
  hpLevel: {
    min: 0,
    max: 25,
  },
  healLevel: {
    min: 0,
    max: 25,
  },
};

const DOUBTFUL = "border-amber-500 ring-1 ring-amber-500";

const CHANGED =
  "border-sky-500 bg-sky-500/15 font-semibold dark:bg-sky-500/20 dark:border-sky-500";

type FieldLimits = {
  min: number;
  max: number;
};

type ScannedStudentFieldsProps = {
  scanned: ScannedStudent;
  item: RosterItem;
  gameServer: GameServer;
  onEdit: (changes: Partial<RosterItem>) => void;
};

type FieldGroupProps = {
  label: string;
  className: string;
  children: ReactNode;
};

type StarSelectProps = Pick<ScannedStudentFieldsProps, "item" | "onEdit"> & {
  title: string;
  className: string | undefined;
};

function FieldGroup({ label, className, children }: FieldGroupProps) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span
        aria-hidden
        className="text-muted-foreground truncate text-[11px] leading-4"
      >
        {label}
      </span>

      <div className={cn("grid gap-0.5", className)}>{children}</div>
    </div>
  );
}

/** After the fifth star, it goes on with the weapon's. */
function StarSelect({ item, onEdit, title, className }: StarSelectProps) {
  function handleChange(value: string) {
    const level = Number(value.slice(1));

    if (value.startsWith("w")) {
      onEdit({
        starLevel: 5,
        ueLevel: level as UELevel,
      });

      return;
    }

    onEdit({
      starLevel: level as StarLevel,
      ueLevel: null,
    });
  }

  return (
    <Select
      value={item.ueLevel ? `w${item.ueLevel}` : `s${item.starLevel}`}
      onValueChange={handleChange}
    >
      <SelectTrigger
        aria-label={title}
        title={title}
        className={cn("h-7! gap-0.5 px-1", className)}
      >
        <StudentStar
          starLevel={item.starLevel}
          ueLevel={item.ueLevel ?? undefined}
          imageClassName="size-5"
          textClassName="text-xs"
        />
      </SelectTrigger>

      <SelectContent>
        {STAR_LEVELS.map((level) => (
          <SelectItem
            key={level}
            value={`s${level}`}
            textValue={level.toString()}
          >
            <StudentStar starLevel={level} imageClassName="size-6" />
          </SelectItem>
        ))}

        {UE_LEVELS.map((level) => (
          <SelectItem key={level} value={`w${level}`} textValue={`UE ${level}`}>
            <StudentStar ueLevel={level} imageClassName="size-6" />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function ScannedStudentFields({
  scanned,
  item,
  gameServer,
  onEdit,
}: ScannedStudentFieldsProps) {
  const t = useTranslations();

  const { current, scan, needsCheck } = scanned;
  const { equipment } = item.student;

  function markOf(...fields: ScannedField[]) {
    if (needsCheck && fields.some((field) => scan.uncertain.includes(field))) {
      return DOUBTFUL;
    }

    return current && fields.some((field) => item[field] !== current[field])
      ? CHANGED
      : undefined;
  }

  function titleOf(label: string, value: number | null, before?: number) {
    return before === undefined || before === value
      ? label
      : t("tools.roster.scan.results.before", {
          label,
          value: before,
        });
  }

  function numberInput(field: NumericField, label: string) {
    return (
      <ClampedNumberInput
        {...FIELD_LIMITS[field]}
        value={item[field]}
        aria-label={label}
        title={titleOf(label, item[field], current?.[field])}
        className={cn(
          "no-arrows h-7 min-w-0 px-0.5 text-center text-sm tabular-nums md:text-sm",
          markOf(field),
        )}
        onValueChange={(value) =>
          onEdit({
            [field]: value,
          })
        }
      />
    );
  }

  const hasBondGear =
    hasBondGearOnServer(item.student, gameServer) || item.equipmentSlot4 > 0;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid grid-cols-[3.25rem_repeat(2,minmax(0,1fr))] items-center gap-3 text-sm">
        <StarSelect
          item={item}
          title={t("tools.roster.scan.fields.stars")}
          className={markOf("starLevel", "ueLevel")}
          onEdit={onEdit}
        />

        <div className="flex items-center gap-1.5">
          <span aria-hidden className="text-muted-foreground text-xs">
            Lv.
          </span>

          {numberInput("level", t("tools.roster.scan.fields.level"))}
        </div>

        <div className="flex items-center gap-1.5">
          <Image src={bondImage} alt="" className="size-4 shrink-0" />

          {numberInput("relationshipRank", t("tools.roster.scan.fields.bond"))}
        </div>
      </div>

      <div className="grid grid-cols-[4fr_4fr_3fr] gap-2.5">
        <FieldGroup
          label={t("tools.roster.scan.fields.skills")}
          className="grid-cols-4"
        >
          {numberInput("ex", t("tools.roster.rosterItemEditor.ex"))}
          {numberInput("basic", t("tools.roster.rosterItemEditor.basic"))}
          {numberInput("enhanced", t("tools.roster.rosterItemEditor.enhanced"))}
          {numberInput("sub", t("tools.roster.rosterItemEditor.sub"))}
        </FieldGroup>

        <FieldGroup
          label={t("tools.roster.scan.fields.equipment")}
          className="grid-cols-4"
        >
          {numberInput(
            "equipmentSlot1",
            equipment[0] ?? t("tools.roster.rosterItemEditor.slot1"),
          )}

          {numberInput(
            "equipmentSlot2",
            equipment[1] ?? t("tools.roster.rosterItemEditor.slot2"),
          )}

          {numberInput(
            "equipmentSlot3",
            equipment[2] ?? t("tools.roster.rosterItemEditor.slot3"),
          )}

          {hasBondGear &&
            numberInput(
              "equipmentSlot4",
              t("tools.roster.rosterItemEditor.bondItem"),
            )}
        </FieldGroup>

        <FieldGroup
          label={t("tools.roster.scan.fields.talents")}
          className="grid-cols-3"
        >
          {numberInput("hpLevel", t("tools.roster.rosterItemEditor.hp"))}

          {numberInput(
            "attackLevel",
            t("tools.roster.rosterItemEditor.attack"),
          )}

          {numberInput("healLevel", t("tools.roster.rosterItemEditor.healing"))}
        </FieldGroup>
      </div>
    </div>
  );
}
