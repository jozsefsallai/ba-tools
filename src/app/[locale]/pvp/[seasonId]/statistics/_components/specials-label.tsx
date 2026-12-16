import { StudentTile } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/team-icons";
import type { SeasonMatch } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import { useStudents } from "@/hooks/use-students";

export function SpecialsLabel({
  studentIds,
}: {
  studentIds: SeasonMatch["ownTeam"];
}) {
  const { studentMap } = useStudents();

  const names = studentIds.flatMap((id) =>
    id
      ? [
          studentMap[id]?.name ?? id,
        ]
      : [],
  );

  return (
    <span className="flex min-w-0 items-center gap-3">
      <span className="flex gap-0.5">
        {studentIds.map((studentId, index) => (
          <StudentTile
            key={index}
            studentId={studentId}
            className="h-8 w-9 sm:h-8 sm:w-9"
          />
        ))}
      </span>

      <span className="flex min-w-0 flex-col text-xs leading-tight text-muted-foreground">
        {names.map((name) => (
          <span key={name} className="truncate">
            {name}
          </span>
        ))}
      </span>
    </span>
  );
}
