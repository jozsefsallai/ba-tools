"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { StatisticsSection } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/section";
import {
  SortedHint,
  SortSelect,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_components/sort-select";
import { useStatistics } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/statistics-provider";
import { VisibleDefenseList } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/visible-defense-list";
import { VisibleDefensePicker } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/visible-defense-picker";
import {
  NOTHING_PICKED,
  pickedDefenses,
  visibleDefenses,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/hidden-teams";
import {
  matchesOfType,
  RECORD_SORTS,
  type RecordSort,
  sortByRecord,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import { EmptyNotice } from "@/components/common/empty-state";
import { PagedItems } from "@/components/common/paged-items";

const DEFENSES_PER_PAGE = 10;

export function HiddenTeamStatistics() {
  const t = useTranslations();

  const { matches } = useStatistics();

  const [picked, setPicked] = useState(NOTHING_PICKED);
  const [sort, setSort] = useState<RecordSort>("battles");

  const defenses = useMemo(
    () => visibleDefenses(matchesOfType(matches, "attack")),
    [
      matches,
    ],
  );

  const shown = sortByRecord(pickedDefenses(defenses, picked), sort);

  return (
    <div className="flex min-w-0 flex-col gap-10">
      <StatisticsSection
        title={t("tools.pvp.statistics.hiddenTeams.lookup")}
        description={t("tools.pvp.statistics.hiddenTeams.lookupHint")}
      >
        <VisibleDefensePicker picked={picked} onChange={setPicked} />
      </StatisticsSection>

      <StatisticsSection
        title={t("tools.pvp.statistics.hiddenTeams.title")}
        description={
          <SortedHint sort={sort}>
            {t("tools.pvp.statistics.hiddenTeams.description")}
          </SortedHint>
        }
        action={
          <SortSelect value={sort} options={RECORD_SORTS} onChange={setSort} />
        }
      >
        {shown.length === 0 ? (
          <EmptyNotice>
            {t(
              defenses.length === 0
                ? "tools.pvp.statistics.teams.empty"
                : "tools.pvp.statistics.hiddenTeams.noMatches",
            )}
          </EmptyNotice>
        ) : (
          <PagedItems
            key={`${picked.join()}-${sort}`}
            items={shown}
            pageSize={DEFENSES_PER_PAGE}
          >
            {(visible) => (
              <VisibleDefenseList
                defenses={visible}
                open={picked.every(Boolean)}
              />
            )}
          </PagedItems>
        )}
      </StatisticsSection>
    </div>
  );
}
