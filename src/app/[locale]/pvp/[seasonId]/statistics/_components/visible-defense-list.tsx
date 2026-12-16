import { ChevronDownIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { DefenseReport } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/defense-report";
import {
  RecordGauge,
  RecordText,
  WinRate,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_components/record-gauge";
import { StudentTile } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/team-icons";
import type { VisibleDefense } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/hidden-teams";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";
import { useStudents } from "@/hooks/use-students";
import { cn } from "@/lib/utils";

const TILE_CLASS_NAME = "h-9 w-10 sm:h-9 sm:w-10";

type VisibleDefenseRowProps = {
  defense: VisibleDefense;
  defaultOpen: boolean;
};

type VisibleDefenseListProps = {
  defenses: VisibleDefense[];
  open: boolean;
};

function VisibleDefenseRow({ defense, defaultOpen }: VisibleDefenseRowProps) {
  const t = useTranslations();

  const format = useStatsFormat();
  const { studentMap } = useStudents();

  const [open, setOpen] = useState(defaultOpen);

  const { record, teams } = defense;
  const [front, ...specials] = defense.students;

  const names = defense.students.map((studentId) =>
    studentId
      ? (studentMap[studentId]?.name ?? studentId)
      : t("tools.pvp.statistics.emptySlot"),
  );

  const [frontName, ...specialNames] = names;

  return (
    <li className="border-b last:border-b-0">
      <div className="relative grid grid-cols-[auto_minmax(0,1fr)_2.75rem_1rem] items-center gap-3 py-2.5 text-sm @2xl:grid-cols-[auto_minmax(0,1fr)_6rem_2.75rem_4rem_4rem_1rem] @4xl:grid-cols-[auto_minmax(0,1fr)_12rem_2.75rem_4.5rem_6.5rem_1rem] @2xl:gap-4">
        <span className="flex gap-2 pl-1">
          <StudentTile studentId={front} className={TILE_CLASS_NAME} />

          <span className="flex gap-0.5">
            {specials.map((studentId, index) => (
              <StudentTile
                key={index}
                studentId={studentId}
                className={TILE_CLASS_NAME}
              />
            ))}
          </span>
        </span>

        <span className="flex min-w-0 flex-col">
          <span className="truncate">{frontName}</span>

          <span className="truncate text-xs text-muted-foreground">
            {format.list(specialNames)}
          </span>
        </span>

        <RecordGauge
          record={record}
          battleRole="attack"
          className="hidden @2xl:flex"
        />

        <WinRate record={record} className="text-right" />

        <RecordText
          record={record}
          className="hidden text-right text-xs @2xl:block"
        />

        <span className="hidden text-right text-muted-foreground @2xl:block">
          {t("tools.pvp.statistics.hiddenTeams.teams", {
            count: teams,
          })}
        </span>

        <button
          type="button"
          aria-expanded={open}
          aria-label={t("tools.pvp.statistics.students.details", {
            name: format.list(names),
          })}
          className="text-muted-foreground after:absolute after:inset-0"
          onClick={() => setOpen((current) => !current)}
        >
          <ChevronDownIcon
            className={cn("size-4 transition-transform", open && "rotate-180")}
          />
        </button>
      </div>

      {open && <DefenseReport defense={defense} />}
    </li>
  );
}

export function VisibleDefenseList({
  defenses,
  open,
}: VisibleDefenseListProps) {
  return (
    <ul className="@container border-y">
      {defenses.map((defense) => (
        <VisibleDefenseRow
          key={`${defense.key}-${open}`}
          defense={defense}
          defaultOpen={open}
        />
      ))}
    </ul>
  );
}
