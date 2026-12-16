"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { OpponentLabel } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/opponent-label";
import {
  RecordGauge,
  RecordText,
  WinRate,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_components/record-gauge";
import { StatisticsSection } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/section";
import {
  SortedHint,
  SortSelect,
  type StatisticsSort,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_components/sort-select";
import { useStatistics } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/statistics-provider";
import {
  type BattleRecord,
  battleCount,
  type OpponentStats,
  opponentStats,
  sortByRecord,
  sumRecords,
} from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/records";
import { useStatsFormat } from "@/app/[locale]/pvp/[seasonId]/statistics/_lib/use-stats-format";
import { EmptyNotice } from "@/components/common/empty-state";
import { SearchBar } from "@/components/common/list-controls";
import { PagedItems } from "@/components/common/paged-items";
import { Readout } from "@/components/common/readout";
import type { PVPMatchType } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { Id } from "~convex/dataModel";

const OPPONENTS_PER_PAGE = 20;

const SORTS = [
  "battles",
  "recent",
  "best",
  "worst",
] as const satisfies StatisticsSort[];

const ROW_CLASS_NAME =
  "grid grid-cols-2 items-center gap-x-6 gap-y-2 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_5rem]";

type Opponent = {
  opponent: OpponentStats;
  record: BattleRecord;
};

type RoleResultsProps = {
  record: BattleRecord;
  battleRole: PVPMatchType;
};

type OpponentRowProps = {
  seasonId: Id<"pvpSeason">;
  opponent: OpponentStats;
};

function sortOpponents(opponents: Opponent[], sort: StatisticsSort) {
  return sort === "recent"
    ? opponents.toSorted((a, b) => b.opponent.lastMetAt - a.opponent.lastMetAt)
    : sortByRecord(opponents, sort);
}

function RoleResults({ record, battleRole }: RoleResultsProps) {
  const t = useTranslations();

  if (battleCount(record) === 0) {
    return (
      <span className="text-xs text-muted-foreground">
        {t(`tools.pvp.statistics.opponents.none.${battleRole}`)}
      </span>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex items-baseline justify-between gap-2">
        <WinRate record={record} />
        <RecordText record={record} className="text-xs" />
      </div>

      <RecordGauge record={record} battleRole={battleRole} />
    </div>
  );
}

function OpponentRow({ seasonId, opponent }: OpponentRowProps) {
  const format = useStatsFormat();

  return (
    <li
      className={cn(ROW_CLASS_NAME, "border-b py-2.5 text-sm last:border-b-0")}
    >
      <span className="flex min-w-0 items-center justify-between gap-3 pl-1 max-md:col-span-2">
        <OpponentLabel seasonId={seasonId} opponent={opponent} />

        <span className="shrink-0 text-muted-foreground md:hidden">
          {format.day(opponent.lastMetAt)}
        </span>
      </span>

      <RoleResults record={opponent.attack} battleRole="attack" />
      <RoleResults record={opponent.defense} battleRole="defense" />

      <span className="text-right text-muted-foreground max-md:hidden">
        {format.day(opponent.lastMetAt)}
      </span>
    </li>
  );
}

export function OpponentStatistics() {
  const t = useTranslations();

  const { season, matches } = useStatistics();

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<StatisticsSort>("battles");

  const format = useStatsFormat();

  const opponents = useMemo(
    () =>
      opponentStats(matches).map((opponent) => ({
        opponent,
        record: sumRecords(opponent.attack, opponent.defense),
      })),
    [
      matches,
    ],
  );

  const namedMatches = opponents.reduce(
    (sum, { record }) => sum + battleCount(record),
    0,
  );

  const query = search.trim().toLowerCase();

  const shown = sortOpponents(
    opponents.filter(({ opponent }) =>
      opponent.name.toLowerCase().includes(query),
    ),
    sort,
  );

  return (
    <div className="flex min-w-0 flex-col gap-10">
      <Readout
        className="gap-x-10 border-t sm:columns-2"
        items={[
          {
            label: t("tools.pvp.statistics.opponents.different"),
            value: format.number(opponents.length),
          },
          {
            label: t("tools.pvp.statistics.opponents.metAgain"),
            value: format.number(
              opponents.filter(({ record }) => battleCount(record) > 1).length,
            ),
          },
          {
            label: t("tools.pvp.statistics.opponents.bothWays"),
            value: format.number(
              opponents.filter(
                ({ opponent }) =>
                  battleCount(opponent.attack) > 0 &&
                  battleCount(opponent.defense) > 0,
              ).length,
            ),
          },
          {
            label: t("tools.pvp.statistics.opponents.unnamed"),
            value: format.number(matches.length - namedMatches),
          },
        ]}
      />

      <StatisticsSection
        title={t("tools.pvp.statistics.opponents.title")}
        description={
          <SortedHint sort={sort}>
            {t("tools.pvp.statistics.opponents.description")}
          </SortedHint>
        }
        action={<SortSelect value={sort} options={SORTS} onChange={setSort} />}
      >
        {(opponents.length > OPPONENTS_PER_PAGE || search) && (
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder={t("tools.pvp.statistics.opponents.search")}
          />
        )}

        {shown.length === 0 ? (
          <EmptyNotice>
            {t(
              opponents.length === 0
                ? "tools.pvp.statistics.opponents.empty"
                : "tools.pvp.statistics.opponents.noMatches",
            )}
          </EmptyNotice>
        ) : (
          <PagedItems
            key={`${query}-${sort}`}
            items={shown}
            pageSize={OPPONENTS_PER_PAGE}
          >
            {(visible) => (
              <div>
                <div
                  className={cn(
                    ROW_CLASS_NAME,
                    "border-b pb-2 text-xs text-muted-foreground",
                  )}
                >
                  <span className="pl-1 max-md:hidden">
                    {t("tools.pvp.statistics.opponents.name")}
                  </span>

                  <span>{t("tools.pvp.statistics.opponents.attacked")}</span>
                  <span>{t("tools.pvp.statistics.opponents.defended")}</span>

                  <span className="text-right max-md:hidden">
                    {t("tools.pvp.statistics.opponents.lastMet")}
                  </span>
                </div>

                <ul className="border-b">
                  {visible.map(({ opponent }) => (
                    <OpponentRow
                      key={opponent.key}
                      seasonId={season._id}
                      opponent={opponent}
                    />
                  ))}
                </ul>
              </div>
            )}
          </PagedItems>
        )}
      </StatisticsSection>
    </div>
  );
}
