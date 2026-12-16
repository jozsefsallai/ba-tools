import { useTranslations } from "next-intl";
import {
  type SeasonMatch,
  streaksOf,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";
import { Readout, type ReadoutItem } from "@/components/common/readout";

type StreakReadoutProps = {
  matches: SeasonMatch[];
  items: ReadoutItem[];
};

export function StreakReadout({ matches, items }: StreakReadoutProps) {
  const t = useTranslations();

  const format = useStatsFormat();

  const { current, longest } = streaksOf(matches);

  return (
    <Readout
      className="border-t"
      items={[
        ...items,
        {
          label: t("tools.pvp.statistics.streaks.current"),
          value: current
            ? t(
                `tools.pvp.statistics.streaks.${current.won ? "wins" : "losses"}`,
                {
                  count: current.length,
                },
              )
            : t("common.notAvailable"),
        },
        {
          label: t("tools.pvp.statistics.streaks.longestWins"),
          value: format.number(longest.wins),
        },
        {
          label: t("tools.pvp.statistics.streaks.longestLosses"),
          value: format.number(longest.losses),
        },
      ]}
    />
  );
}
