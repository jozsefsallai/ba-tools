"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { PVPFormationEditorStrip } from "@/app/[locale]/pvp/_components/pvp-formation-editor-strip";
import { STRIKER_SLOTS } from "@/app/[locale]/pvp/_lib/team";
import type { PVPFormationStudentItem } from "@/app/[locale]/pvp/_lib/types";
import { EmptyCard } from "@/components/common/empty-card";
import { StudentCard } from "@/components/common/student-card";
import { StudentPicker } from "@/components/common/student-picker";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Translate } from "@/i18n/types";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { preventTouchContextMenu, TOUCH_DRAG_CLASS } from "@/lib/dnd-mobile";
import { PVP_COUNTER_RANGES, type PVPCounterRange } from "@/lib/types";
import { cn } from "@/lib/utils";

const RANGE_VALUE_PREFIX = "range:";

type Counter = PVPFormationStudentItem["counter"];

type PVPDefenseTeamStripProps = {
  formation: PVPFormationStudentItem[];
  students: LayoutStudent[];
  onUpdate(index: number, item: Partial<PVPFormationStudentItem>): void;
  onMove(from: number, to: number): void;
  searchMode?: boolean;
};

type PVPDefenseTeamStripItemProps = {
  id: string;
  triggerId: string;
  item: PVPFormationStudentItem;
  index: number;
  onUpdate: PVPDefenseTeamStripProps["onUpdate"];
  searchMode: boolean;
  students: LayoutStudent[];
};

export function PVPDefenseTeamStrip({
  formation,
  students,
  onUpdate,
  onMove,
  searchMode = false,
}: PVPDefenseTeamStripProps) {
  return (
    <PVPFormationEditorStrip
      formation={formation}
      onMove={onMove}
      onClear={(index) =>
        onUpdate(index, {
          student: undefined,
          counter: undefined,
        })
      }
      renderItem={(item, index, id, triggerId) => (
        <PVPDefenseTeamStripItem
          id={id}
          triggerId={triggerId}
          item={item}
          index={index}
          onUpdate={onUpdate}
          searchMode={searchMode}
          students={selectableStudents(students, formation, index)}
        />
      )}
    />
  );
}

function selectableStudents(
  students: LayoutStudent[],
  formation: PVPFormationStudentItem[],
  index: number,
) {
  const current = formation[index].student;
  const combatClass = index < STRIKER_SLOTS ? "Main" : "Support";

  return students.filter(
    (student) =>
      student.id === current?.id ||
      (student.combatClass === combatClass &&
        !formation.some(
          (other, otherIndex) =>
            otherIndex !== index && other.student?.id === student.id,
        )),
  );
}

function criterionSelectValue(criterion: Counter) {
  if (!criterion) {
    return "student";
  }

  if (criterion.kind === "tank" || criterion.kind === "any") {
    return criterion.kind;
  }

  return `${RANGE_VALUE_PREFIX}${criterion.value}`;
}

function criterionUpdate(value: string): Partial<PVPFormationStudentItem> {
  if (value === "student") {
    return {
      counter: undefined,
    };
  }

  if (value === "tank" || value === "any") {
    return {
      student: undefined,
      counter: {
        kind: value,
      },
    };
  }

  return {
    student: undefined,
    counter: {
      kind: "range",
      value: Number(value.slice(RANGE_VALUE_PREFIX.length)) as PVPCounterRange,
    },
  };
}

function criterionCardLabel(criterion: Counter, t: Translate) {
  if (!criterion) {
    return undefined;
  }

  if (criterion.kind === "tank") {
    return t("tools.pvp.stats.counterCardTank");
  }

  if (criterion.kind === "any") {
    return t("tools.pvp.stats.counterCardAny");
  }

  return t("tools.pvp.stats.counterCardRange", {
    range: criterion.value,
  });
}

function DefenseSlotCard({
  student,
  criterionLabel,
}: {
  student?: LayoutStudent;
  criterionLabel?: string;
}) {
  if (criterionLabel !== undefined) {
    return (
      <EmptyCard
        className="w-[95px] border-primary/60 bg-primary/20 opacity-80"
        label={criterionLabel || undefined}
      />
    );
  }

  if (student) {
    return <StudentCard student={student} />;
  }

  return <EmptyCard className="w-[95px]" />;
}

function PVPDefenseTeamStripItem({
  id,
  triggerId,
  item,
  index,
  onUpdate,
  searchMode,
  students,
}: PVPDefenseTeamStripItemProps) {
  const t = useTranslations();

  const criterionTrigger = useRef<HTMLButtonElement>(null);

  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id,
    animateLayoutChanges: () => false,
  });

  const isStriker = index < STRIKER_SLOTS;
  const slot = isStriker ? `D${index + 1}` : `S${index + 1}`;
  const criterion = searchMode ? item.counter : undefined;
  const criterionLabel = criterionCardLabel(criterion, t);

  function focusIcon() {
    requestAnimationFrame(() => document.getElementById(triggerId)?.focus());
  }

  const card = (
    <Button
      id={triggerId}
      data-pvp-formation-card=""
      data-pvp-formation-index={index}
      ref={setActivatorNodeRef}
      type="button"
      variant="ghost"
      className={cn(
        "h-auto touch-manipulation cursor-grab rounded-lg p-0 active:cursor-grabbing [&_img]:pointer-events-none [&_img]:select-none",
        TOUCH_DRAG_CLASS,
      )}
      onContextMenu={preventTouchContextMenu}
      {...attributes}
      {...listeners}
      aria-label={t("tools.pvp.stats.selectDefenseSlot", {
        slot,
      })}
      onClick={criterion ? () => criterionTrigger.current?.click() : undefined}
    >
      <DefenseSlotCard student={item.student} criterionLabel={criterionLabel} />
    </Button>
  );

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={cn(
        "group relative flex w-[88px] shrink-0 flex-col items-center gap-1 rounded-xl p-1 max-md:@max-[420px]/formation:w-[80px] max-md:@max-[380px]/formation:w-[68px]",
        isDragging && "opacity-45",
      )}
    >
      {searchMode && (
        <Select
          value={criterionSelectValue(criterion)}
          onValueChange={(value) => {
            onUpdate(index, criterionUpdate(value));

            requestAnimationFrame(() =>
              document.getElementById(`${triggerId}-criterion`)?.focus(),
            );
          }}
        >
          <SelectTrigger
            ref={criterionTrigger}
            id={`${triggerId}-criterion`}
            className={cn(
              "h-8 w-full gap-1 bg-background! bg-linear-to-b px-1 text-[10px]",
              isStriker
                ? "border-type-red/40 from-type-red/10 to-type-red/10"
                : "border-type-blue/40 from-type-blue/10 to-type-blue/10",
            )}
            aria-label={t("tools.pvp.stats.selectDefenseSlot", {
              slot,
            })}
          >
            <SelectValue className="min-w-0" />
          </SelectTrigger>

          <SelectContent>
            {isStriker ? (
              <StrikerCriterionOptions />
            ) : (
              <SpecialCriterionOptions />
            )}
          </SelectContent>
        </Select>
      )}

      <div className="relative h-[73px] w-[78px] max-md:@max-[420px]/formation:h-[66px] max-md:@max-[420px]/formation:w-[71px] max-md:@max-[380px]/formation:h-[56px] max-md:@max-[380px]/formation:w-[60px]">
        <div className="[zoom:0.82] max-md:@max-[420px]/formation:[zoom:0.745] max-md:@max-[380px]/formation:[zoom:0.634]">
          {criterion ? (
            card
          ) : (
            <StudentPicker
              students={students}
              onStudentSelected={(student) =>
                onUpdate(index, {
                  student,
                  counter: undefined,
                })
              }
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                focusIcon();
              }}
            >
              {card}
            </StudentPicker>
          )}
        </div>

        {(item.student || criterion) && (
          <Button
            type="button"
            variant="secondary"
            size="icon-xs"
            className="absolute -right-2 -top-2 rounded-full border-2 border-background opacity-0 shadow-md group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100"
            aria-label={t("tools.pvp.stats.removeDefenseStudent", {
              name: item.student?.name ?? criterionLabel ?? "criterion",
            })}
            onClick={() => {
              onUpdate(index, {
                student: undefined,
                counter: undefined,
              });

              focusIcon();
            }}
          >
            <XIcon />
          </Button>
        )}
      </div>

      <div
        className={cn(
          "flex items-center rounded-md px-2 py-1 text-xs font-bold leading-none text-white",
          isStriker ? "bg-type-red" : "bg-type-blue",
        )}
      >
        {slot}
      </div>
    </div>
  );
}

function StrikerCriterionOptions() {
  const t = useTranslations();

  return (
    <SelectGroup>
      <SelectItem value="student">
        {t("tools.pvp.stats.counterSlotStudent")}
      </SelectItem>

      {PVP_COUNTER_RANGES.map((range) => (
        <SelectItem key={range} value={`${RANGE_VALUE_PREFIX}${range}`}>
          {t("tools.pvp.stats.counterSlotRange", {
            range,
          })}
        </SelectItem>
      ))}

      <SelectItem value="tank">
        {t("tools.pvp.stats.counterSlotTank")}
      </SelectItem>
    </SelectGroup>
  );
}

function SpecialCriterionOptions() {
  const t = useTranslations();

  return (
    <SelectGroup>
      <SelectItem value="student">
        {t("tools.pvp.stats.counterSlotStudent")}
      </SelectItem>

      <SelectItem value="any">{t("tools.pvp.stats.counterSlotAny")}</SelectItem>
    </SelectGroup>
  );
}
