import { useTranslations } from "next-intl";
import { STRIKER_SLOTS } from "@/app/[locale]/pvp/_lib/team";
import type { SeasonMatch } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import { Hint } from "@/components/common/hint";
import { StudentIconTile } from "@/components/common/student-icon-tile";
import { useStudents } from "@/hooks/use-students";
import { cn } from "@/lib/utils";

const TILE_CLASS_NAME = "h-9 w-10 sm:h-11 sm:w-12";

type TeamIconsProps = {
  studentIds: SeasonMatch["ownTeam"];
  className?: string;
};

type StudentTileProps = {
  studentId: string | null;
  className?: string;
};

export function StudentTile({ studentId, className }: StudentTileProps) {
  const t = useTranslations();

  const { studentMap } = useStudents();

  const student = studentId ? studentMap[studentId] : undefined;

  if (!student) {
    return (
      <div
        role="img"
        aria-label={studentId ?? t("tools.pvp.statistics.emptySlot")}
        className={cn(
          TILE_CLASS_NAME,
          "shrink-0 -skew-x-[11deg] rounded-sm border border-dashed",
          className,
        )}
      />
    );
  }

  return (
    <Hint label={student.name}>
      <span className="block">
        <StudentIconTile
          student={student}
          alt={student.name}
          className={cn(TILE_CLASS_NAME, className)}
        />
      </span>
    </Hint>
  );
}

export function TeamIcons({ studentIds, className }: TeamIconsProps) {
  return (
    <div className={cn("flex w-fit gap-2.5 px-1", className)}>
      {[
        studentIds.slice(0, STRIKER_SLOTS),
        studentIds.slice(STRIKER_SLOTS),
      ].map((group, groupIndex) => (
        <div key={groupIndex} className="flex gap-0.5">
          {group.map((studentId, index) => (
            <StudentTile key={index} studentId={studentId} />
          ))}
        </div>
      ))}
    </div>
  );
}
