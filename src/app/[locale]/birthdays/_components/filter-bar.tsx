"use client";

import { SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";

type FilterBarProps = {
  search: string;
  onSearchChange: (value: string) => void;
};

export function FilterBar({ search, onSearchChange }: FilterBarProps) {
  const t = useTranslations();

  return (
    <div className="relative w-full sm:w-72">
      <SearchIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />

      <Input
        type="search"
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
        placeholder={t("tools.birthdays.filters.searchPlaceholder")}
        aria-label={t("tools.birthdays.filters.searchPlaceholder")}
        className="h-8 pl-8"
      />
    </div>
  );
}
