"use client";

import { useTranslations } from "next-intl";
import { BondRank } from "@/app/[locale]/rosters/_components/bond-rank";
import { RosterStudentCard } from "@/app/[locale]/rosters/_components/roster-student-card";
import {
  equipmentText,
  type RosterItem,
  skillsText,
  studentShortName,
  TALENT_FIELDS,
} from "@/app/[locale]/rosters/_lib/roster-items";
import { useBuildLabels } from "@/app/[locale]/rosters/_lib/use-build-labels";
import { BORROW_SLOT_GAMEMODES } from "@/lib/types";
import { cn } from "@/lib/utils";

type BorrowSectionsProps = {
  items: RosterItem[];
  selected: string | null;
  onSelect: (studentId: string) => void;
};

type BorrowStudentProps = {
  item: RosterItem;
  selected: boolean;
  onSelect: (studentId: string) => void;
};

function BorrowStudent({ item, selected, onSelect }: BorrowStudentProps) {
  const labelOf = useBuildLabels();

  const { student } = item;

  const talents = TALENT_FIELDS.filter((field) => item[field] > 0).map(
    (field) => `${labelOf(field, student)} ${item[field]}`,
  );

  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onSelect(student.id)}
      className={cn(
        "hover:bg-accent/60 focus-visible:ring-ring flex w-full cursor-pointer items-center gap-3 rounded-lg py-2 pr-3 pl-2 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
        selected && "bg-accent ring-primary hover:bg-accent ring-2 ring-inset",
      )}
    >
      <RosterStudentCard item={item} className="shrink-0 [zoom:0.8]" />

      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center justify-between gap-2">
          <span className="truncate text-sm font-medium">
            {studentShortName(student)}
          </span>

          <BondRank rank={item.relationshipRank} />
        </span>

        <span className="text-muted-foreground flex flex-wrap gap-x-3 text-xs whitespace-nowrap tabular-nums">
          <span>{skillsText(item)}</span>
          <span>{equipmentText(item)}</span>
        </span>

        {talents.length > 0 && (
          <span className="text-muted-foreground truncate text-xs tabular-nums">
            {talents.join(" / ")}
          </span>
        )}
      </span>
    </button>
  );
}

export function BorrowSections({
  items,
  selected,
  onSelect,
}: BorrowSectionsProps) {
  const t = useTranslations();

  const modes = BORROW_SLOT_GAMEMODES.map((mode) => ({
    mode,
    students: items.filter(
      ({ featuredBorrowSlot }) => featuredBorrowSlot === mode,
    ),
  })).filter(({ students }) => students.length > 0);

  if (modes.length === 0) {
    return null;
  }

  return (
    <section className="@container flex flex-col gap-3">
      <h2 className="text-lg font-bold">
        {t("tools.roster.view.featuredBorrow.title")}
      </h2>

      <div className="grid gap-4 @min-[44rem]:grid-cols-2 @min-[90rem]:grid-cols-4">
        {modes.map(({ mode, students }) => (
          <section
            key={mode}
            className="flex min-w-0 flex-col gap-1 rounded-lg border p-1.5"
          >
            <h3 className="px-2 pt-1.5 pb-1 text-sm font-semibold">
              {t(`tools.roster.view.featuredBorrow.modes.${mode}`)}
            </h3>

            {students.map((item) => (
              <BorrowStudent
                key={item.student.id}
                item={item}
                selected={item.student.id === selected}
                onSelect={onSelect}
              />
            ))}
          </section>
        ))}
      </div>
    </section>
  );
}
