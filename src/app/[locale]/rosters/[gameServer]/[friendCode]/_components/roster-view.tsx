"use client";

import type { FunctionReturnType } from "convex/server";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { RosterTileGrid } from "@/app/[locale]/rosters/_components/roster-tile-grid";
import { RosterWorkspace } from "@/app/[locale]/rosters/_components/roster-workspace";
import { useShowBuilds } from "@/app/[locale]/rosters/_components/show-builds-switch";
import {
  savedRosterItems,
  studentShortName,
} from "@/app/[locale]/rosters/_lib/roster-items";
import { useStudentSelection } from "@/app/[locale]/rosters/_lib/use-student-selection";
import { BorrowSections } from "@/app/[locale]/rosters/[gameServer]/[friendCode]/_components/borrow-sections";
import { RosterHeader } from "@/app/[locale]/rosters/[gameServer]/[friendCode]/_components/roster-header";
import { RosterToolbar } from "@/app/[locale]/rosters/[gameServer]/[friendCode]/_components/roster-toolbar";
import {
  StudentBuild,
  StudentBuildActions,
} from "@/app/[locale]/rosters/[gameServer]/[friendCode]/_components/student-build";
import {
  countActiveFilters,
  listRosterItems,
  type RosterFilters,
  type RosterSortOption,
} from "@/app/[locale]/rosters/[gameServer]/[friendCode]/_lib/roster-filters";
import { EmptyNotice } from "@/components/common/empty-state";
import { MessageBox } from "@/components/common/message-box";
import { Button } from "@/components/ui/button";
import { useStudents } from "@/hooks/use-students";
import { useQueryWithStatus } from "@/lib/convex";
import type { GameServer } from "@/lib/types";
import { api } from "~convex/api";

const NO_FILTERS: RosterFilters = {};

export type PublicRoster = FunctionReturnType<
  typeof api.roster.getByGameServerAndFriendCode
>;

type RosterViewProps = {
  gameServer: GameServer;
  friendCode: string;
  initialRoster?: PublicRoster;
};

export function RosterView({
  gameServer,
  friendCode,
  initialRoster,
}: RosterViewProps) {
  const t = useTranslations();

  const query = useQueryWithStatus(api.roster.getByGameServerAndFriendCode, {
    gameServer,
    friendCode,
  });

  if (query.status === "error") {
    return (
      <MessageBox className="border-destructive bg-destructive/10 text-xl text-foreground">
        {t("tools.roster.view.failedToLoad")}
      </MessageBox>
    );
  }

  const roster = query.data ?? initialRoster;

  if (!roster) {
    return <MessageBox>{t("tools.roster.view.loadingRoster")}</MessageBox>;
  }

  return (
    <div className="flex min-w-0 flex-col gap-8">
      <RosterHeader roster={roster} />
      <RosterStudents roster={roster} />
    </div>
  );
}

function RosterStudents({ roster }: { roster: PublicRoster }) {
  const t = useTranslations();

  const { students } = useStudents();

  const [showBuilds, setShowBuilds] = useShowBuilds();

  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sort, setSort] = useState<RosterSortOption>("default");

  const items = useMemo(
    () => savedRosterItems(roster.students, students),
    [
      roster.students,
      students,
    ],
  );

  const listed = useMemo(
    () =>
      listRosterItems(items, {
        search,
        filters,
        sort,
      }),
    [
      items,
      search,
      filters,
      sort,
    ],
  );

  const entries = useMemo(
    () =>
      listed.map((item) => ({
        id: item.student.id,
        item,
      })),
    [
      listed,
    ],
  );

  const selection = useStudentSelection(
    entries.map(({ id }) => id),
    {
      unlistedIds: items
        .filter(({ featuredBorrowSlot }) => featuredBorrowSlot)
        .map(({ student }) => student.id),
    },
  );

  const selected = items.find(
    ({ student }) => student.id === selection.current,
  );

  const isNarrowed = search.trim() !== "" || countActiveFilters(filters) > 0;

  function handleSearch(query: string) {
    setSearch(query);

    const [match] = listRosterItems(items, {
      search: query,
      filters,
      sort,
    });

    if (selection.wide && query.trim() !== "" && match) {
      selection.select(match.student.id);
    }
  }

  function handleFilter(changes: Partial<RosterFilters>) {
    setFilters((current) => ({
      ...current,
      ...changes,
    }));
  }

  function clearFilters() {
    setSearch("");
    setFilters(NO_FILTERS);
  }

  if (items.length === 0) {
    return <EmptyNotice>{t("tools.roster.view.noStudents")}</EmptyNotice>;
  }

  return (
    <RosterWorkspace
      selection={selection}
      scrollKey={selection.current}
      title={selected ? studentShortName(selected.student) : ""}
      position={
        selection.index >= 0
          ? t("tools.roster.panel.position", {
              position: selection.index + 1,
              total: listed.length,
            })
          : ""
      }
      panel={
        selected && (
          <StudentBuild item={selected} gameServer={roster.gameServer} />
        )
      }
      footer={
        selected && (
          <StudentBuildActions item={selected} friendCode={roster.friendCode} />
        )
      }
    >
      <BorrowSections
        items={items}
        selected={selection.highlighted}
        onSelect={selection.select}
      />

      <section className="mt-4 flex flex-col gap-3 first:mt-0">
        <h2 className="text-lg font-bold">
          {t("tools.roster.view.allStudents")}
        </h2>

        <RosterToolbar
          studentCount={items.length}
          search={search}
          filters={filters}
          sort={sort}
          showBuilds={showBuilds}
          onSearch={handleSearch}
          onFilter={handleFilter}
          onSort={setSort}
          onShowBuilds={setShowBuilds}
        />

        {isNarrowed && (
          <div className="flex items-center gap-2 text-sm">
            <p role="status" className="text-muted-foreground tabular-nums">
              {t("tools.roster.view.results", {
                count: listed.length,
                total: items.length,
              })}
            </p>

            <Button
              variant="link"
              size="sm"
              className="text-foreground underline"
              onClick={clearFilters}
            >
              {t("tools.roster.view.clearFilters")}
            </Button>
          </div>
        )}

        {entries.length === 0 ? (
          <EmptyNotice>{t("common.noResults")}</EmptyNotice>
        ) : (
          <RosterTileGrid
            entries={entries}
            selected={selection.highlighted}
            showBuilds={showBuilds}
            onSelect={selection.select}
          />
        )}
      </section>
    </RosterWorkspace>
  );
}
