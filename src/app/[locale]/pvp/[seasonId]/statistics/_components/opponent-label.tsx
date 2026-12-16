import { StudentTile } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/team-icons";
import type { OpponentStats } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import { Link } from "@/i18n/navigation";
import type { Id } from "~convex/dataModel";

type OpponentLabelProps = {
  seasonId: Id<"pvpSeason">;
  opponent: OpponentStats;
};

export function OpponentLabel({ seasonId, opponent }: OpponentLabelProps) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <StudentTile
        studentId={opponent.studentRepId ?? null}
        className="h-8 w-9 sm:h-8 sm:w-9"
      />

      {opponent.presetId ? (
        <Link
          href={`/pvp/${seasonId}/presets/opponents/${opponent.presetId}/history`}
          className="truncate font-medium underline-offset-4 hover:underline"
        >
          {opponent.name}
        </Link>
      ) : (
        <span className="truncate font-medium">{opponent.name}</span>
      )}
    </span>
  );
}
