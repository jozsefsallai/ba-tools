import { useTranslations } from "next-intl";
import { Breakdown } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/breakdown";
import {
  rankGapRecords,
  type SeasonMatch,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";
import type { PVPMatchType } from "@/lib/types";

type RankGapBreakdownProps = {
  matches: SeasonMatch[];
  battleRole: PVPMatchType;
};

export function RankGapBreakdown({
  matches,
  battleRole,
}: RankGapBreakdownProps) {
  const t = useTranslations();

  const format = useStatsFormat();

  return (
    <Breakdown
      title={t(`tools.pvp.statistics.${battleRole}.rankGap`)}
      description={t(`tools.pvp.statistics.${battleRole}.rankGapHint`)}
      entries={rankGapRecords(matches)}
      battleRole={battleRole}
      renderLabel={({ from, to }) =>
        to === 1
          ? t(`tools.pvp.statistics.rankGap.${battleRole}.over`, {
              from: format.percent(from),
            })
          : t(`tools.pvp.statistics.rankGap.${battleRole}.between`, {
              from: format.percent(from),
              to: format.percent(to),
            })
      }
    />
  );
}
