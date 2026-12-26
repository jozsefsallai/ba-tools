"use client";

import { SlidersHorizontalIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { ShowBuildsSwitch } from "@/app/[locale]/rosters/_components/show-builds-switch";
import { RosterFilterFields } from "@/app/[locale]/rosters/[gameServer]/[friendCode]/_components/roster-filter-fields";
import {
  countActiveFilters,
  ROSTER_SORT_OPTIONS,
  type RosterFilters,
  type RosterSortOption,
} from "@/app/[locale]/rosters/[gameServer]/[friendCode]/_lib/roster-filters";
import { SearchBar } from "@/components/common/list-controls";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type RosterToolbarProps = {
  studentCount: number;
  search: string;
  filters: RosterFilters;
  sort: RosterSortOption;
  showBuilds: boolean;
  onSearch: (search: string) => void;
  onFilter: (changes: Partial<RosterFilters>) => void;
  onSort: (sort: RosterSortOption) => void;
  onShowBuilds: (showBuilds: boolean) => void;
};

export function RosterToolbar({
  studentCount,
  search,
  filters,
  sort,
  showBuilds,
  onSearch,
  onFilter,
  onSort,
  onShowBuilds,
}: RosterToolbarProps) {
  const t = useTranslations();

  const [filtersOpen, setFiltersOpen] = useState(false);

  const filtersId = useId();

  const activeFilters = countActiveFilters(filters);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex-1 max-sm:basis-full sm:min-w-56">
          <SearchBar
            value={search}
            onChange={onSearch}
            placeholder={t("tools.roster.panel.search", {
              count: studentCount,
            })}
          />
        </div>

        <div className="flex gap-2 max-sm:w-full">
          <Button
            variant="outline"
            aria-expanded={filtersOpen}
            aria-controls={filtersOpen ? filtersId : undefined}
            onClick={() => setFiltersOpen(!filtersOpen)}
          >
            <SlidersHorizontalIcon />
            {t("tools.roster.view.filters")}
            {activeFilters > 0 && ` (${activeFilters})`}
          </Button>

          <Select
            value={sort}
            onValueChange={(option) => onSort(option as RosterSortOption)}
          >
            <SelectTrigger
              aria-label={t("tools.roster.view.sort")}
              className="min-w-0 max-sm:flex-1"
            >
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              {ROSTER_SORT_OPTIONS.map((option) => (
                <SelectItem key={option} value={option}>
                  {t(`tools.roster.view.sortOptions.${option}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <ShowBuildsSwitch checked={showBuilds} onChange={onShowBuilds} />
      </div>

      {filtersOpen && (
        <RosterFilterFields
          id={filtersId}
          filters={filters}
          onChange={onFilter}
        />
      )}
    </div>
  );
}
