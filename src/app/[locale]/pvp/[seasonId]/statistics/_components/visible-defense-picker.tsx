import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import {
  NOTHING_PICKED,
  type VisibleStudents,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/hidden-teams";
import { StudentIconTile } from "@/components/common/student-icon-tile";
import { StudentPicker } from "@/components/common/student-picker";
import { Button } from "@/components/ui/button";
import { useStudents } from "@/hooks/use-students";
import { cn } from "@/lib/utils";

const TILE_CLASS_NAME = "h-12 w-12 sm:h-14 sm:w-15";

const EMPTY_TILE_CLASS_NAME =
  "flex -skew-x-[11deg] items-center justify-center rounded-sm border text-muted-foreground";

const VISIBLE_SLOTS = [
  "D1",
  "S1",
  "S2",
];

const HIDDEN_SLOTS = [
  "D2",
  "D3",
  "D4",
];

type VisibleDefensePickerProps = {
  picked: VisibleStudents;
  onChange: (picked: VisibleStudents) => void;
};

type PickerSlotProps = VisibleDefensePickerProps & {
  index: number;
};

type SlotProps = {
  label: string;
  children: ReactNode;
};

function Slot({ label, children }: SlotProps) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      {children}

      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}

function PickerSlot({ index, picked, onChange }: PickerSlotProps) {
  const t = useTranslations();

  const { students, studentMap } = useStudents();

  const studentId = picked[index];
  const student = studentId ? studentMap[studentId] : undefined;
  const slot = VISIBLE_SLOTS[index];
  const kind = index === 0 ? "front" : "special";
  const combatClass = index === 0 ? "Main" : "Support";

  return (
    <Slot label={slot}>
      <StudentPicker
        students={students.filter(
          ({ id, combatClass: studentClass }) =>
            studentClass === combatClass &&
            (id === studentId || !picked.includes(id)),
        )}
        onStudentSelected={({ id }) =>
          onChange(picked.with(index, id) as VisibleStudents)
        }
      >
        <button
          type="button"
          aria-label={t(`tools.pvp.statistics.hiddenTeams.pick.${kind}`, {
            slot,
            name: student?.name ?? t("tools.pvp.statistics.emptySlot"),
          })}
          className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {student ? (
            <StudentIconTile student={student} className={TILE_CLASS_NAME} />
          ) : (
            <span
              className={cn(
                EMPTY_TILE_CLASS_NAME,
                TILE_CLASS_NAME,
                "border-foreground/40 bg-background hover:bg-accent",
              )}
            >
              <PlusIcon className="size-5 skew-x-[11deg]" />
            </span>
          )}
        </button>
      </StudentPicker>
    </Slot>
  );
}

export function VisibleDefensePicker({
  picked,
  onChange,
}: VisibleDefensePickerProps) {
  const t = useTranslations();

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
      <div className="flex gap-3 px-1.5 sm:gap-4">
        <div className="flex gap-0.5">
          <PickerSlot index={0} picked={picked} onChange={onChange} />

          {HIDDEN_SLOTS.map((slot) => (
            <Slot key={slot} label={slot}>
              <span
                className={cn(
                  EMPTY_TILE_CLASS_NAME,
                  TILE_CLASS_NAME,
                  "border-transparent bg-muted text-lg font-semibold max-sm:w-9",
                )}
              >
                <span aria-hidden className="skew-x-[11deg]">
                  ?
                </span>
              </span>
            </Slot>
          ))}
        </div>

        <div className="flex gap-0.5">
          <PickerSlot index={1} picked={picked} onChange={onChange} />
          <PickerSlot index={2} picked={picked} onChange={onChange} />
        </div>
      </div>

      {picked.some(Boolean) && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => onChange(NOTHING_PICKED)}
        >
          {t("tools.pvp.statistics.hiddenTeams.clear")}
        </Button>
      )}
    </div>
  );
}
