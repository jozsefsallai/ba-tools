"use client";

import type { PaginationStatus } from "convex/react";
import { ChevronsUpDownIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { LayoutStudent } from "@/lib/data/layout-students";
import { buildStudentPortraitUrl } from "@/lib/url";
import { cn } from "@/lib/utils";

const LOAD_MORE_COUNT = 30;
const LOAD_MORE_THRESHOLD = 100;

type PresetOption = {
  _id: string;
  name: string;
  opponentStudentRepId?: string;
  team?: Array<{
    studentId?: string;
  }>;
};

type PVPPresetPickerProps = {
  presets: PresetOption[] | undefined;
  /** Fallback matches by student rep, rendered as a separate group. */
  repPresets?: PresetOption[];
  placeholder: string;
  onSelect: (id: string) => void;
  className?: string;
  studentMap?: Record<string, LayoutStudent>;
  search: string;
  onSearchChange: (value: string) => void;
  paginationStatus?: PaginationStatus;
  loadMore?: (numItems: number) => void;
};

type PresetOptionItemProps = {
  preset: PresetOption;
  studentMap?: Record<string, LayoutStudent>;
  onSelect: () => void;
};

function isNearBottom(list: HTMLElement) {
  return (
    list.scrollTop + list.clientHeight >=
    list.scrollHeight - LOAD_MORE_THRESHOLD
  );
}

function PresetOptionItem({
  preset,
  studentMap,
  onSelect,
}: PresetOptionItemProps) {
  const representative = preset.opponentStudentRepId
    ? studentMap?.[preset.opponentStudentRepId]
    : undefined;

  return (
    <CommandItem
      value={preset._id}
      className="min-h-12 gap-2 px-3 py-2"
      onSelect={onSelect}
    >
      {representative && (
        <img
          src={buildStudentPortraitUrl(representative)}
          alt=""
          title={representative.name}
          className="size-8 rounded-sm object-cover"
        />
      )}

      <span className="w-40 truncate max-md:w-auto max-md:min-w-0 max-md:flex-1">
        {preset.name}
      </span>

      {studentMap && (
        <span className="ml-auto flex shrink-0 gap-0.5">
          {(preset.team ?? []).map((item, index) => {
            const student = item.studentId
              ? studentMap[item.studentId]
              : undefined;

            return student ? (
              <img
                key={`${preset._id}-${index}`}
                src={buildStudentPortraitUrl(student)}
                alt=""
                title={student.name}
                className="size-7 rounded-sm object-cover max-md:size-6"
              />
            ) : (
              <span
                key={`${preset._id}-${index}`}
                className="size-7 rounded-sm border border-dashed max-md:size-6"
              />
            );
          })}
        </span>
      )}
    </CommandItem>
  );
}

export function PVPPresetPicker({
  presets,
  repPresets,
  placeholder,
  onSelect,
  className,
  studentMap,
  search,
  onSearchChange,
  paginationStatus,
  loadMore,
}: PVPPresetPickerProps) {
  const t = useTranslations();

  const [open, setOpen] = useState(false);

  const loadingMoreRef = useRef(false);

  const loading =
    presets === undefined || paginationStatus === "LoadingFirstPage";

  const presetList = presets ?? [];

  useEffect(() => {
    loadingMoreRef.current = paginationStatus === "LoadingMore";
  }, [
    paginationStatus,
  ]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const list = document.querySelector<HTMLElement>(
      "[data-slot=command-list]",
    );

    if (list) {
      list.scrollTop = 0;
    }
  }, [
    open,
    search,
  ]);

  useEffect(() => {
    if (!open || paginationStatus !== "CanLoadMore" || !loadMore) {
      return;
    }

    const list = document.querySelector<HTMLElement>(
      "[data-slot=command-list]",
    );

    if (list && isNearBottom(list) && !loadingMoreRef.current) {
      loadingMoreRef.current = true;
      loadMore(LOAD_MORE_COUNT);
    }
  }, [
    loadMore,
    open,
    paginationStatus,
    presets?.length,
  ]);

  function renderItem(preset: PresetOption) {
    return (
      <PresetOptionItem
        key={preset._id}
        preset={preset}
        studentMap={studentMap}
        onSelect={() => {
          onSelect(preset._id);
          setOpen(false);
        }}
      />
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn("w-full justify-between", className)}
          disabled={loading}
        >
          <span className="truncate">
            {loading ? t("tools.pvp.presetPicker.loading") : placeholder}
          </span>

          <ChevronsUpDownIcon />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0 max-md:w-[calc(100vw-2rem)]">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder={t("tools.pvp.presetPicker.search")}
            value={search}
            onValueChange={onSearchChange}
          />

          <CommandList
            onScroll={(event) => {
              if (
                paginationStatus === "CanLoadMore" &&
                loadMore &&
                isNearBottom(event.currentTarget) &&
                !loadingMoreRef.current
              ) {
                loadingMoreRef.current = true;
                loadMore(LOAD_MORE_COUNT);
              }
            }}
          >
            <CommandEmpty>{t("tools.pvp.presetPicker.empty")}</CommandEmpty>

            {repPresets && repPresets.length > 0 ? (
              <>
                {presetList.length > 0 && (
                  <CommandGroup
                    heading={t("tools.pvp.presetPicker.nameMatches")}
                  >
                    {presetList.map(renderItem)}
                  </CommandGroup>
                )}

                <CommandGroup
                  heading={t("tools.pvp.presetPicker.studentRepMatches")}
                >
                  {repPresets.map(renderItem)}
                </CommandGroup>
              </>
            ) : (
              presetList.map(renderItem)
            )}

            {paginationStatus === "LoadingMore" && (
              <div className="px-3 py-2 text-center text-xs text-muted-foreground">
                {t("common.loadingMore")}
              </div>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
