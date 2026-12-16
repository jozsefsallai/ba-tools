import { useTranslations } from "next-intl";
import { useStatistics } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/statistics-provider";
import type { SeasonMatch } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { buildPvpCounterSearchHref } from "@/lib/pvp/counter-link";

export function FindCounters({
  studentIds,
}: {
  studentIds: SeasonMatch["opponentTeam"];
}) {
  const t = useTranslations();

  const {
    season: { seasonNumber },
  } = useStatistics();

  if (!seasonNumber) {
    return null;
  }

  return (
    <Button variant="outline" size="sm" asChild>
      <Link
        href={buildPvpCounterSearchHref({
          seasonNumber,
          defenseTeam: studentIds.map((studentId) => ({
            studentId: studentId ?? undefined,
          })),
        })}
      >
        {t("tools.pvp.presets.findCounters")}
      </Link>
    </Button>
  );
}
