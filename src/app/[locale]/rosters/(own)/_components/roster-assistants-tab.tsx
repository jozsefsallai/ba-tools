"use client";

import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { toast } from "sonner";
import { BondRank } from "@/app/[locale]/rosters/_components/bond-rank";
import { RosterStudentCard } from "@/app/[locale]/rosters/_components/roster-student-card";
import {
  equipmentText,
  type RosterItem,
  skillsText,
  studentShortName,
} from "@/app/[locale]/rosters/_lib/roster-items";
import { EmptyState } from "@/components/common/empty-state";
import { StudentPicker } from "@/components/common/student-picker";
import { Button } from "@/components/ui/button";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { BORROW_SLOT_GAMEMODES, type BorrowSlotGameMode } from "@/lib/types";

const SLOTS_PER_MODE = 3;

type RosterAssistantsTabProps = {
  items: RosterItem[];
  onUpdate: (update: (items: RosterItem[]) => RosterItem[]) => void;
  onShowStudents: () => void;
};

type AssistantModeProps = {
  mode: BorrowSlotGameMode;
  items: RosterItem[];
  onAssign: (studentId: string, replaced: RosterItem | null) => void;
  onClear: (studentId: string) => void;
};

type AssistantSlotProps = {
  item: RosterItem | null;
  modeName: string;
  candidates: LayoutStudent[];
  onAssign: (studentId: string) => void;
  onClear: () => void;
};

function EmptySlotCard() {
  return (
    <span
      aria-hidden
      className="bg-muted h-[90px] w-[97px] shrink-0 skew-x-[-11deg] rounded-[11%] border border-dashed [zoom:0.8]"
    />
  );
}

function AssistantDetails({ item }: { item: RosterItem }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="text-sm leading-tight font-medium wrap-anywhere">
        {studentShortName(item.student)}
      </span>

      <div className="text-muted-foreground flex flex-wrap gap-x-3 text-xs whitespace-nowrap tabular-nums">
        <BondRank rank={item.relationshipRank} />
        <span>{skillsText(item)}</span>
        <span>{equipmentText(item)}</span>
      </div>
    </div>
  );
}

function AssistantSlot({
  item,
  modeName,
  candidates,
  onAssign,
  onClear,
}: AssistantSlotProps) {
  const t = useTranslations();

  const pickerRef = useRef<HTMLButtonElement>(null);

  const name = item ? studentShortName(item.student) : "";

  function handleClear() {
    onClear();

    // The remove button goes away with the student
    pickerRef.current?.focus();
  }

  return (
    <li className="flex items-center gap-3 p-2 max-sm:gap-2">
      {item ? (
        <>
          <RosterStudentCard item={item} className="shrink-0 [zoom:0.8]" />
          <AssistantDetails item={item} />
        </>
      ) : (
        <>
          <EmptySlotCard />

          <span className="text-muted-foreground min-w-0 flex-1 text-sm">
            {t("tools.roster.editor.assistants.emptySlot")}
          </span>
        </>
      )}

      <div className="flex shrink-0 items-center gap-1">
        {item && (
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground size-8"
            aria-label={t("tools.roster.editor.assistants.removeStudent", {
              name,
            })}
            onClick={handleClear}
          >
            <XIcon />
          </Button>
        )}

        <StudentPicker
          students={candidates}
          onStudentSelected={({ id }) => onAssign(id)}
          noStudentText={t("tools.roster.editor.assistants.notInRoster")}
          className="w-[min(20rem,calc(100vw-2rem))]"
        >
          <Button
            ref={pickerRef}
            variant="outline"
            size="sm"
            aria-label={
              item
                ? t("tools.roster.editor.assistants.changeStudent", {
                    name,
                  })
                : t("tools.roster.editor.assistants.assignStudent", {
                    mode: modeName,
                  })
            }
          >
            {item
              ? t("tools.roster.editor.assistants.change")
              : t("tools.roster.editor.assistants.assign")}
          </Button>
        </StudentPicker>
      </div>
    </li>
  );
}

function AssistantMode({ mode, items, onAssign, onClear }: AssistantModeProps) {
  const t = useTranslations();

  const modeName = t(`tools.roster.view.featuredBorrow.modes.${mode}`);

  const assistants = items.filter(
    ({ featuredBorrowSlot }) => featuredBorrowSlot === mode,
  );

  const candidates = items
    .filter(({ featuredBorrowSlot }) => featuredBorrowSlot !== mode)
    .map(({ student }) => student);

  // Nothing stops a roster from having more than the game allows
  const slots = Array.from(
    {
      length: Math.max(SLOTS_PER_MODE, assistants.length),
    },
    (_, index) => assistants[index] ?? null,
  );

  return (
    <section className="flex min-w-0 flex-col gap-1 rounded-lg border p-1.5">
      <h2 className="px-2 pt-1.5 pb-1 text-sm font-semibold">{modeName}</h2>

      <ul className="flex flex-col gap-1">
        {slots.map((item, index) => (
          <AssistantSlot
            // By position, so that the focus stays on the slot when its student changes
            key={index}
            item={item}
            modeName={modeName}
            candidates={candidates}
            onAssign={(studentId) => onAssign(studentId, item)}
            onClear={() => item && onClear(item.student.id)}
          />
        ))}
      </ul>

      {assistants.length > SLOTS_PER_MODE && (
        <p className="px-2 pb-1.5 text-sm text-amber-700 dark:text-amber-400">
          {t("tools.roster.editor.assistants.tooMany", {
            count: SLOTS_PER_MODE,
          })}
        </p>
      )}
    </section>
  );
}

export function RosterAssistantsTab({
  items,
  onUpdate,
  onShowStudents,
}: RosterAssistantsTabProps) {
  const t = useTranslations();

  function setSlots(slots: Map<string, BorrowSlotGameMode | null>) {
    onUpdate((current) =>
      current.map((item) => {
        const slot = slots.get(item.student.id);

        return slot === undefined
          ? item
          : {
              ...item,
              featuredBorrowSlot: slot,
            };
      }),
    );
  }

  function handleAssign(
    mode: BorrowSlotGameMode,
    studentId: string,
    replaced: RosterItem | null,
  ) {
    const slots = new Map<string, BorrowSlotGameMode | null>();

    if (replaced) {
      slots.set(replaced.student.id, null);
    }

    slots.set(studentId, mode);
    setSlots(slots);

    const assigned = items.find(({ student }) => student.id === studentId);

    // A student only has one slot, and the one they left may be out of view
    if (assigned?.featuredBorrowSlot) {
      toast(
        t("tools.roster.editor.assistants.moved", {
          name: studentShortName(assigned.student),
          mode: t(
            `tools.roster.view.featuredBorrow.modes.${assigned.featuredBorrowSlot}`,
          ),
        }),
        {
          // The usual corner has the save button
          position: "top-center",
        },
      );
    }
  }

  if (items.length === 0) {
    return (
      <EmptyState
        title={t("tools.roster.editor.empty.title")}
        description={t("tools.roster.editor.assistants.noStudents")}
        action={
          <Button onClick={onShowStudents}>
            {t("tools.roster.editor.assistants.goToStudents")}
          </Button>
        }
      />
    );
  }

  return (
    <div className="@container">
      <div className="grid gap-4 @min-[48rem]:grid-cols-2">
        {BORROW_SLOT_GAMEMODES.map((mode) => (
          <AssistantMode
            key={mode}
            mode={mode}
            items={items}
            onAssign={(studentId, replaced) =>
              handleAssign(mode, studentId, replaced)
            }
            onClear={(studentId) =>
              setSlots(
                new Map([
                  [
                    studentId,
                    null,
                  ],
                ]),
              )
            }
          />
        ))}
      </div>
    </div>
  );
}
