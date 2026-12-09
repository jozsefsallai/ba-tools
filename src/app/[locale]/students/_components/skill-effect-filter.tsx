"use client";

import {
  ChevronDownIcon,
  PlusIcon,
  SearchIcon,
  SwordIcon,
  XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  MultiSelectFilter,
  type MultiSelectFilterOption,
} from "@/components/common/multi-select-filter";
import { SkillEffectIcon } from "@/components/common/skill-effect-icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-mobile";
import type { Messages } from "@/i18n/types";
import { SKILL_EFFECT_CATEGORY_TEXT } from "@/lib/skills/effect-category-styles";
import {
  createConditionMatcher,
  createSkillEffectMatcher,
  DAMAGE_EFFECT_ID,
  type FilterableEffectCategory,
  getAlternativeTargets,
  resolveSkillEffectOptions,
  SKILL_EFFECT_FILTER_CATEGORIES,
  SKILL_SLOTS,
  type SkillEffectAlternative,
  type SkillEffectCondition,
  type SkillEffectFilterCategory,
  type SkillEffectFilterOption,
  type SkillSlot,
} from "@/lib/skills/skill-effect-filter";
import type { SkillTarget } from "@/lib/skills/skill-targets";
import { cn } from "@/lib/utils";

type FallbackNameKey =
  keyof Messages["tools"]["students"]["skillEffects"]["fallbackNames"];

const SUMMARY_ICONS = 3;

const NAMED_EFFECTS = 4;

export function useSkillEffectName() {
  const t = useTranslations();

  return (option: SkillEffectFilterOption) => {
    if (option.name) {
      return option.name;
    }

    const key =
      `tools.students.skillEffects.fallbackNames.${option.iconName}` as `tools.students.skillEffects.fallbackNames.${FallbackNameKey}`;

    if (option.iconName && t.has(key)) {
      return t(key);
    }

    return option.fallbackName ?? option.id;
  };
}

function EffectIcon({
  option,
  className,
}: {
  option: SkillEffectFilterOption;
  className?: string;
}) {
  if (option.id === DAMAGE_EFFECT_ID) {
    return (
      <span
        aria-hidden
        className={cn(
          "flex shrink-0 items-center justify-center rounded-md bg-zinc-800 text-white dark:bg-zinc-200 dark:text-zinc-900",
          className,
        )}
      >
        <SwordIcon className="size-[60%]" strokeWidth={2.5} />
      </span>
    );
  }

  return (
    <span aria-hidden className={cn("shrink-0", className)}>
      <SkillEffectIcon iconUrl={option.iconUrl} className="size-full" />
    </span>
  );
}

type SkillEffectFilterProps = {
  options: SkillEffectFilterOption[];
  conditions: SkillEffectCondition[];
  onChange: (conditions: SkillEffectCondition[]) => void;
  studentIds: string[];
};

const anyAlternative = (effects: string[]): SkillEffectAlternative => ({
  effects,
  slots: [],
  targets: [],
});

export function SkillEffectFilter({
  options,
  conditions,
  onChange,
  studentIds,
}: SkillEffectFilterProps) {
  const t = useTranslations();

  const effectName = useSkillEffectName();

  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [open, setOpen] = useState(false);

  const isMobile = useIsMobile();

  const editingCondition =
    editing === null ? null : (conditions[editing] ?? null);

  const optionsById = useMemo(
    () =>
      new Map(
        options.map((option) => [
          option.id,
          option,
        ]),
      ),
    [
      options,
    ],
  );

  const categoryEffects = useMemo(() => {
    const result = new Map<SkillEffectFilterCategory, string[]>();

    for (const option of options) {
      result.set(option.category, [
        ...(result.get(option.category) ?? []),
        option.id,
      ]);
    }

    return result;
  }, [
    options,
  ]);

  function wholeCategory(
    alternative: SkillEffectAlternative,
  ): FilterableEffectCategory | null {
    for (const [category, ids] of categoryEffects) {
      if (
        category !== "Damage" &&
        ids.length > 1 &&
        ids.length === alternative.effects.length &&
        ids.every((id) => alternative.effects.includes(id))
      ) {
        return category;
      }
    }

    return null;
  }

  const counts = useMemo(() => {
    const others = createSkillEffectMatcher(
      conditions.filter((_, index) => index !== editing),
      optionsById,
    );

    const pool = others ? studentIds.filter(others) : studentIds;
    const condition = editing === null ? [] : (conditions[editing] ?? []);

    const result = new Map<string, number>();

    for (const option of options) {
      const meets = createConditionMatcher(
        [
          ...condition,
          anyAlternative([
            option.id,
          ]),
        ],
        optionsById,
      );

      result.set(option.id, pool.filter(meets).length);
    }

    return result;
  }, [
    options,
    optionsById,
    studentIds,
    conditions,
    editing,
  ]);

  const resultCount = useMemo(() => {
    const matches = createSkillEffectMatcher(conditions, optionsById);
    return matches ? studentIds.filter(matches).length : studentIds.length;
  }, [
    conditions,
    optionsById,
    studentIds,
  ]);

  const normalizedQuery = query.trim().toLocaleLowerCase();

  const groups = SKILL_EFFECT_FILTER_CATEGORIES.map((category) => ({
    category,
    options: options.filter(
      (option) =>
        option.category === category &&
        (!normalizedQuery ||
          effectName(option).toLocaleLowerCase().includes(normalizedQuery) ||
          option.fallbackName?.includes(query.trim())),
    ),
  })).filter((group) => group.options.length > 0);

  const pickedEffects = resolveSkillEffectOptions(
    new Set(conditions.flat().flatMap((a) => a.effects)),
    optionsById,
  );

  const isActive = conditions.length > 0;

  function commit(next: SkillEffectCondition[]) {
    const cleaned = next.map((condition) =>
      condition.filter((a) => a.effects.length > 0),
    );

    const kept = cleaned.map((condition) => condition.length > 0);

    if (editing !== null) {
      setEditing(
        kept[editing] ? kept.slice(0, editing).filter(Boolean).length : null,
      );
    }

    onChange(cleaned.filter((_, index) => kept[index]));
  }

  function updateAlternative(
    conditionIndex: number,
    alternativeIndex: number,
    change: Partial<SkillEffectAlternative>,
  ) {
    commit(
      conditions.map((condition, i) =>
        i === conditionIndex
          ? condition.map((a, j) =>
              j === alternativeIndex
                ? {
                    ...a,
                    ...change,
                  }
                : a,
            )
          : condition,
      ),
    );
  }

  function addAlternative(
    conditionIndex: number,
    alternative: SkillEffectAlternative,
  ) {
    commit(
      conditions.map((condition, i) =>
        i === conditionIndex
          ? [
              ...condition,
              alternative,
            ]
          : condition,
      ),
    );
  }

  function isPicked(id: string) {
    const scope = editingCondition ?? conditions.flat();
    return scope.some((a) => a.effects.includes(id));
  }

  function toggle(id: string) {
    if (editing !== null && editingCondition) {
      const own = editingCondition.findIndex(
        (a) => a.effects.length === 1 && a.effects[0] === id,
      );

      if (own >= 0) {
        commit(
          conditions.map((condition, i) =>
            i === editing ? condition.filter((_, j) => j !== own) : condition,
          ),
        );
      } else {
        addAlternative(
          editing,
          anyAlternative([
            id,
          ]),
        );
      }

      return;
    }

    if (isPicked(id)) {
      commit(
        conditions.map((condition) =>
          condition.map((a) => ({
            ...a,
            effects: a.effects.filter((e) => e !== id),
          })),
        ),
      );

      return;
    }

    commit([
      ...conditions,
      [
        anyAlternative([
          id,
        ]),
      ],
    ]);
  }

  function addCategory(category: SkillEffectFilterCategory) {
    const alternative = anyAlternative(categoryEffects.get(category) ?? []);

    if (editing !== null && editingCondition) {
      addAlternative(editing, alternative);
    } else {
      commit([
        ...conditions,
        [
          alternative,
        ],
      ]);
    }
  }

  const slotOptions: MultiSelectFilterOption<SkillSlot>[] = SKILL_SLOTS.map(
    (slot) => ({
      value: slot,
      label: t(`tools.students.skillEffects.slots.${slot}`),
    }),
  );

  function targetOptions(
    alternative: SkillEffectAlternative,
  ): MultiSelectFilterOption<SkillTarget>[] {
    return getAlternativeTargets(
      alternative.effects.map((id) => optionsById.get(id)),
    ).map((target) => ({
      value: target,
      label: t(`tools.students.skillEffects.targets.${target}`),
    }));
  }

  const summaryCategory =
    conditions.length === 1 && conditions[0].length === 1
      ? wholeCategory(conditions[0][0])
      : null;

  function handleOpenChange(next: boolean) {
    setOpen(next);

    if (!next) {
      setQuery("");
      setEditing(null);
    }
  }

  const trigger = (
    <Button
      variant="outline"
      size="sm"
      className={cn("justify-between gap-1.5", {
        "border-primary/60 bg-primary/5 dark:bg-primary/10": isActive,
      })}
    >
      <span className="text-muted-foreground">
        {t("tools.students.filters.skillEffects")}
      </span>

      {summaryCategory ? (
        <span className="max-w-36 truncate font-semibold">
          {t(`tools.students.skillEffects.anyCategory.${summaryCategory}`)}
        </span>
      ) : pickedEffects.length === 1 ? (
        <span className="flex max-w-36 items-center gap-1 font-semibold">
          <EffectIcon option={pickedEffects[0]} className="size-5" />
          <span className="truncate">{effectName(pickedEffects[0])}</span>
        </span>
      ) : (
        pickedEffects.length > 1 && (
          <span className="flex items-center font-semibold">
            {pickedEffects.slice(0, SUMMARY_ICONS).map((option) => (
              <EffectIcon
                key={option.id}
                option={option}
                className="-mr-1 size-5 last:mr-0"
              />
            ))}

            {pickedEffects.length > SUMMARY_ICONS && (
              <span className="ml-1.5 text-xs tabular-nums">
                +{pickedEffects.length - SUMMARY_ICONS}
              </span>
            )}
          </span>
        )
      )}

      <ChevronDownIcon className="text-muted-foreground" />
    </Button>
  );

  const clearButton = (
    <Button variant="ghost" size="sm" onClick={() => commit([])}>
      <XIcon />
      {t("common.filters.clear")}
    </Button>
  );

  const searchBox = (
    <div className="border-b p-2">
      <div className="relative">
        <SearchIcon className="text-muted-foreground absolute top-2 left-2.5 size-4" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("tools.students.skillEffects.search")}
          className="h-8 pl-8"
        />
      </div>
    </div>
  );

  const conditionList = isActive && (
    <ol
      className={cn(
        "bg-muted/40 flex flex-col border-b p-2",
        !isMobile && "max-h-[40vh] overflow-y-auto",
      )}
    >
      {conditions.map((condition, conditionIndex) => (
        <li key={conditionIndex} className="flex flex-col">
          {conditionIndex > 0 && (
            <span className="text-muted-foreground px-2 py-1 text-[11px] font-semibold uppercase tracking-wide">
              {t("tools.students.skillEffects.and")}
            </span>
          )}

          <div
            className={cn(
              "bg-background flex flex-col rounded-md border p-1.5",
              editing === conditionIndex &&
                "border-primary ring-primary/30 ring-2",
            )}
          >
            {condition.map((alternative, alternativeIndex) => (
              <div key={alternativeIndex} className="flex flex-col">
                {alternativeIndex > 0 && (
                  <span className="text-muted-foreground px-1 py-0.5 text-xs">
                    {t("tools.students.skillEffects.or")}
                  </span>
                )}

                <AlternativeRow
                  alternative={alternative}
                  category={wholeCategory(alternative)}
                  optionsById={optionsById}
                  slotOptions={slotOptions}
                  targetOptions={targetOptions(alternative)}
                  onChange={(change) =>
                    updateAlternative(conditionIndex, alternativeIndex, change)
                  }
                  onRemove={() =>
                    updateAlternative(conditionIndex, alternativeIndex, {
                      effects: [],
                    })
                  }
                />
              </div>
            ))}

            <Button
              variant={editing === conditionIndex ? "secondary" : "ghost"}
              size="sm"
              aria-pressed={editing === conditionIndex}
              className="text-muted-foreground mt-1 h-7 self-start px-2 text-xs"
              onClick={() =>
                setEditing(editing === conditionIndex ? null : conditionIndex)
              }
              title={t("tools.students.skillEffects.addAlternative")}
            >
              <PlusIcon />
              {t("tools.students.skillEffects.or")}
            </Button>
          </div>
        </li>
      ))}
    </ol>
  );

  const editingBar = editingCondition && (
    <div className="bg-primary/10 sticky top-0 z-10 flex items-center justify-between gap-2 border-b px-3 py-1.5 text-xs">
      <span>{t("tools.students.skillEffects.editingHint")}</span>
      <Button
        variant="ghost"
        size="sm"
        className="h-7 shrink-0"
        onClick={() => setEditing(null)}
      >
        {t("tools.students.skillEffects.done")}
      </Button>
    </div>
  );

  const effectGrid = (
    <div
      className={cn(
        "flex flex-col gap-3 p-2",
        !isMobile && "max-h-[min(24rem,45vh)] overflow-y-auto",
      )}
    >
      {groups.length === 0 && (
        <p className="text-muted-foreground py-6 text-center text-sm">
          {t("tools.students.skillEffects.noMatches")}
        </p>
      )}

      {groups.map((group) => (
        <section key={group.category} className="flex flex-col gap-1">
          {group.category !== "Damage" && (
            <div className="flex items-center justify-between gap-2 px-1">
              <h3
                className={cn(
                  "text-xs font-semibold",
                  SKILL_EFFECT_CATEGORY_TEXT[group.category],
                )}
              >
                {t(`tools.students.skillEffects.categories.${group.category}`)}
              </h3>

              {(categoryEffects.get(group.category)?.length ?? 0) > 1 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground h-6 px-2 text-xs"
                  onClick={() => addCategory(group.category)}
                >
                  <PlusIcon />
                  {t(
                    `tools.students.skillEffects.anyCategory.${group.category}`,
                  )}
                </Button>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-1 min-[420px]:grid-cols-2 sm:grid-cols-3">
            {group.options.map((option) => {
              const pressed = isPicked(option.id);
              const count = counts.get(option.id) ?? 0;
              const name = effectName(option);

              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={pressed}
                  title={`${name} · ${t("tools.students.filters.results", {
                    count,
                  })}`}
                  onClick={() => toggle(option.id)}
                  className={cn(
                    "hover:bg-accent flex min-w-0 items-center gap-1.5 rounded-md border border-transparent px-1.5 py-1 text-left text-sm outline-none transition-colors focus-visible:ring-ring/50 focus-visible:ring-[3px]",
                    pressed &&
                      "border-primary bg-primary/10 hover:bg-primary/15 dark:bg-primary/20",
                    count === 0 && !pressed && "opacity-45",
                  )}
                >
                  <EffectIcon option={option} className="size-6" />
                  <span className="min-w-0 flex-1 truncate">{name}</span>
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );

  if (isMobile) {
    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogTrigger asChild>{trigger}</DialogTrigger>

        <DialogContent className="flex h-dvh max-h-dvh max-w-full flex-col gap-0 rounded-none border-0 p-0">
          <DialogHeader className="border-b px-4 py-3 pr-12 text-left">
            <DialogTitle className="text-base">
              {t("tools.students.filters.skillEffects")}
            </DialogTitle>
          </DialogHeader>

          {searchBox}

          <div className="min-h-0 flex-1 overflow-y-auto">
            {conditionList}
            {editingBar}
            {effectGrid}
          </div>

          <div className="flex items-center justify-between gap-2 border-t p-2">
            {isActive ? clearButton : <span />}

            <DialogClose asChild>
              <Button size="sm">
                {t("tools.students.skillEffects.showResults", {
                  count: resultCount,
                })}
              </Button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>

      <PopoverContent
        align="start"
        className="flex w-[min(38rem,calc(100vw-2rem))] flex-col p-0"
      >
        {searchBox}
        {conditionList}
        {editingBar}
        {effectGrid}
        {isActive && <div className="border-t p-1">{clearButton}</div>}
      </PopoverContent>
    </Popover>
  );
}

function AlternativeRow({
  alternative,
  category,
  optionsById,
  slotOptions,
  targetOptions,
  onChange,
  onRemove,
}: {
  alternative: SkillEffectAlternative;
  category: FilterableEffectCategory | null;
  optionsById: Map<string, SkillEffectFilterOption>;
  slotOptions: MultiSelectFilterOption<SkillSlot>[];
  targetOptions: MultiSelectFilterOption<SkillTarget>[];
  onChange: (change: Partial<SkillEffectAlternative>) => void;
  onRemove: () => void;
}) {
  const t = useTranslations();

  const effectName = useSkillEffectName();

  const effects = resolveSkillEffectOptions(alternative.effects, optionsById);

  const iconsOnly = effects.length > NAMED_EFFECTS;

  function removeEffect(id: string) {
    onChange({
      effects: alternative.effects.filter((e) => e !== id),
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <div className="flex min-w-0 flex-1 basis-48 flex-wrap items-center gap-1">
        {category ? (
          <span
            className={cn(
              "px-1 text-sm font-semibold",
              SKILL_EFFECT_CATEGORY_TEXT[category],
            )}
          >
            {t(`tools.students.skillEffects.anyCategory.${category}`)}
          </span>
        ) : (
          <>
            {iconsOnly && (
              <span className="text-muted-foreground px-1 text-xs">
                {t("tools.students.skillEffects.anyOf")}
              </span>
            )}

            {effects.map((option) => {
              const name = effectName(option);

              const remove = t("tools.students.skillEffects.remove", {
                name,
              });

              return iconsOnly ? (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => removeEffect(option.id)}
                  title={remove}
                  aria-label={remove}
                  className="hover:bg-accent rounded-sm p-0.5"
                >
                  <EffectIcon option={option} className="size-5" />
                </button>
              ) : (
                <span
                  key={option.id}
                  className="flex min-w-0 items-center gap-1 text-sm font-medium"
                >
                  <EffectIcon option={option} className="size-5" />

                  <span className="truncate">{name}</span>

                  {effects.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeEffect(option.id)}
                      title={remove}
                      aria-label={remove}
                      className="text-muted-foreground hover:text-foreground rounded-sm"
                    >
                      <XIcon className="size-3.5" />
                    </button>
                  )}
                </span>
              );
            })}
          </>
        )}
      </div>

      <div className="flex items-center gap-1">
        <MultiSelectFilter
          label={t("tools.students.skillEffects.slotsLabel")}
          options={slotOptions}
          selected={alternative.slots}
          onChange={(slots) =>
            onChange({
              slots: slots.length === SKILL_SLOTS.length ? [] : slots,
            })
          }
        />

        <MultiSelectFilter
          label={t("tools.students.skillEffects.targetsLabel")}
          options={targetOptions}
          selected={alternative.targets}
          onChange={(targets) =>
            onChange({
              targets,
            })
          }
        />

        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          onClick={onRemove}
          aria-label={t("tools.students.skillEffects.removeAlternative")}
          title={t("tools.students.skillEffects.removeAlternative")}
        >
          <XIcon />
        </Button>
      </div>
    </div>
  );
}
