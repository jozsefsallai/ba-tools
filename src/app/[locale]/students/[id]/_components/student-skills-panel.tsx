"use client";

import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useId, useMemo, useState } from "react";
import { SkillEffectIcon } from "@/components/common/skill-effect-icon";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type {
  SkillEffectText,
  SkillEffectView,
  StudentSkillsView,
  StudentSkillView,
} from "@/lib/data/student-skills.server";
import {
  SKILL_EFFECT_CATEGORY_CHIP,
  SKILL_EFFECT_CATEGORY_TEXT,
} from "@/lib/skills/effect-category-styles";
import { EX_SKILL_MAX_LEVEL, SKILL_MAX_LEVEL } from "@/lib/skills/skill-levels";
import {
  parseSkillMarkup,
  type SkillMarkupNode,
} from "@/lib/skills/skill-markup";
import { ATTACK_TYPE_COLORS } from "@/lib/type-colors";
import { cn } from "@/lib/utils";
import type { AttackType, SkillEffectCategory } from "~prisma";

const CATEGORY_ORDER: SkillEffectCategory[] = [
  "Buff",
  "Debuff",
  "CrowdControl",
  "Heal",
  "Special",
];

type Effects = StudentSkillsView["effects"];

type ResolvedEffect = {
  effect: SkillEffectView;
  text: SkillEffectText | null;
  suffix: string | null;
};

type EffectLookup = (id: string) => ResolvedEffect | undefined;

type Unlocks = {
  weapon: boolean;
  gear: boolean;
};

type SkillDescriptionProps = {
  nodes: SkillMarkupNode[];
  params: string[];
  effectFor: EffectLookup;
};

type SkillCardProps = {
  skill: StudentSkillView;
  childSkills: (skill: StudentSkillView) => StudentSkillView[];
  level: (skill: StudentSkillView) => number;
  effects: Effects;
  iconBackground: string;
  nested?: boolean;
};

type LevelSliderProps = {
  label: string;
  ariaLabel: string;
  value: number;
  max: number;
  onChange: (value: number) => void;
};

type UnlockSwitchProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

function effectLookup(effects: Effects, isFallback: boolean): EffectLookup {
  return (id) => {
    const effect = effects[id];

    if (!effect) {
      return undefined;
    }

    return {
      effect,
      text: isFallback ? (effect.text ?? effect.fallbackText) : effect.text,
      suffix: (isFallback ? effect.fallbackText : effect.text)?.suffix ?? null,
    };
  };
}

function visibleSkills(
  skills: StudentSkillView[],
  form: number,
  unlocks: Unlocks,
): StudentSkillView[] {
  const available = skills.filter(
    (s) =>
      s.formIndices.includes(form) &&
      s.requiredWeaponGrade <= (unlocks.weapon ? 2 : 0) &&
      s.requiredGearTier <= (unlocks.gear ? 2 : 0),
  );

  const replaced = new Set(available.map((s) => s.upgradeOfId));

  return available.filter((s) => !replaced.has(s.id));
}

/** The skill's named effects by category, each name once. */
function groupEffectsByCategory(
  skill: StudentSkillView,
  effectFor: EffectLookup,
) {
  return CATEGORY_ORDER.map((category) => {
    const byName = new Map<string, ResolvedEffect>();

    for (const id of skill.effectIds) {
      const resolved = effectFor(id);
      const name = resolved?.text?.name;

      if (resolved?.effect.category === category && name && !byName.has(name)) {
        byName.set(name, resolved);
      }
    }

    return {
      category,
      effects: [
        ...byName.values(),
      ],
    };
  }).filter((g) => g.effects.length > 0);
}

function EffectLabel({
  resolved,
  children,
}: {
  resolved: ResolvedEffect | undefined;
  children: ReactNode;
}) {
  const effect = resolved?.effect;
  const text = resolved?.text;

  const className = cn(
    "font-semibold",
    effect
      ? SKILL_EFFECT_CATEGORY_TEXT[effect.category]
      : "text-sky-600 dark:text-sky-400",
  );

  const icon = (
    <SkillEffectIcon
      iconUrl={effect?.iconUrl}
      className="mr-0.5 mb-0.5 size-[1.15em] align-middle"
    />
  );

  if (!text?.description) {
    return (
      <span className={className}>
        {icon}
        {children}
      </span>
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            className,
            "cursor-help underline decoration-dotted underline-offset-2",
          )}
        >
          {icon}
          {children}
        </button>
      </PopoverTrigger>

      <PopoverContent className="w-72 text-sm">
        <p className="mb-1 flex items-center gap-1.5 font-semibold">
          <SkillEffectIcon iconUrl={effect?.iconUrl} className="size-5" />
          {text.name}
        </p>

        <p className="text-muted-foreground whitespace-pre-line">
          {text.description}
        </p>
      </PopoverContent>
    </Popover>
  );
}

function SkillDescription({ nodes, params, effectFor }: SkillDescriptionProps) {
  return nodes.map((node, i) => {
    const key = `${node.kind}-${i}`;

    switch (node.kind) {
      case "text":
        return node.text;

      case "param":
        return (
          <span
            key={key}
            className="font-bold text-sky-600 tabular-nums dark:text-sky-400"
          >
            {params[node.index]}
          </span>
        );

      case "suffix": {
        const value = params[node.index] ?? "";
        const suffix = effectFor(node.id)?.suffix;

        return (
          <span key={key} className="text-muted-foreground">
            （
            <span className="font-bold text-sky-600 tabular-nums dark:text-sky-400">
              {suffix ? suffix.replace("[0]", value) : value}
            </span>
            ）
          </span>
        );
      }

      case "effect":
        return (
          <EffectLabel key={key} resolved={effectFor(node.id)}>
            <SkillDescription
              nodes={node.children}
              params={params}
              effectFor={effectFor}
            />
          </EffectLabel>
        );

      case "stat":
        return (
          <span key={key} className="font-semibold">
            <SkillDescription
              nodes={node.children}
              params={params}
              effectFor={effectFor}
            />
          </span>
        );
    }

    return null;
  });
}

function EffectChips({
  skill,
  effectFor,
}: {
  skill: StudentSkillView;
  effectFor: EffectLookup;
}) {
  const t = useTranslations();

  const groups = groupEffectsByCategory(skill, effectFor);

  if (groups.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1.5">
      {groups.map(({ category, effects }) => (
        <div key={category} className="flex flex-wrap items-center gap-1">
          <span className="text-muted-foreground text-xs">
            {t(`tools.students.detail.skills.categories.${category}`)}
          </span>

          {effects.map(({ effect, text }) => (
            <span
              key={effect.id}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-medium",
                SKILL_EFFECT_CATEGORY_CHIP[category],
                SKILL_EFFECT_CATEGORY_TEXT[category],
              )}
            >
              <SkillEffectIcon iconUrl={effect?.iconUrl} className="size-4" />
              {text?.name}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

function SkillCard({
  skill,
  childSkills,
  level,
  effects,
  iconBackground,
  nested = false,
}: SkillCardProps) {
  const t = useTranslations();

  const locale = useLocale();

  const index = Math.min(level(skill), skill.maxLevel) - 1;
  const template = skill.templates[skill.levelTemplates[index]];

  const nodes = useMemo(
    () => (template ? parseSkillMarkup(template) : []),
    [
      template,
    ],
  );

  const cost = skill.type === "EX" ? skill.costs[index] : undefined;

  const costLabel =
    cost === undefined
      ? null
      : t("tools.students.detail.skills.cost", {
          cost,
        });

  const children = childSkills(skill);
  const isFallbackLevel = skill.fallbackLevels.includes(index + 1);
  const fallbackLang = locale === "ja" ? "en" : "ja";

  const effectFor = effectLookup(effects, skill.isFallback || isFallbackLevel);

  return (
    <div
      className={cn(
        "flex flex-col gap-3",
        nested
          ? "border-l-2 pl-3"
          : "bg-background rounded-lg border px-4 py-3",
      )}
    >
      <div className="flex items-center gap-3">
        <div
          className={cn(
            "relative flex size-12 shrink-0 items-center justify-center rounded-lg p-1",
            iconBackground,
          )}
        >
          {skill.iconUrl && (
            <img
              src={skill.iconUrl}
              alt=""
              aria-hidden
              className="size-full object-contain"
              loading="lazy"
            />
          )}

          {costLabel && (
            <span
              title={costLabel}
              className={cn(
                "ring-card absolute -right-2 -bottom-2 flex size-6 items-center justify-center rounded-full text-sm font-bold text-white tabular-nums ring-2",
                iconBackground,
              )}
            >
              <span aria-hidden>{cost}</span>

              <span className="sr-only">{costLabel}</span>
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-col">
          <span className="text-muted-foreground text-xs font-medium uppercase tracking-wide">
            {skill.useCondition ??
              (skill.source === "Additional"
                ? t("tools.students.detail.skills.additional")
                : t(`tools.students.detail.skills.types.${skill.type}`))}
          </span>

          <h3 className="font-semibold leading-tight">{skill.name}</h3>
        </div>
      </div>

      {nodes.length > 0 && (
        <p
          lang={isFallbackLevel ? fallbackLang : undefined}
          className="text-sm leading-relaxed whitespace-pre-line"
        >
          <SkillDescription
            nodes={nodes}
            params={skill.params[index] ?? []}
            effectFor={effectFor}
          />
        </p>
      )}

      {isFallbackLevel && (
        <p className="text-muted-foreground text-xs">
          {t("tools.students.detail.skills.levelFallback")}
        </p>
      )}

      <EffectChips skill={skill} effectFor={effectFor} />

      {children.length > 0 && (
        <div className="flex flex-col gap-4">
          {children.map((child) => (
            <SkillCard
              key={child.id}
              skill={child}
              childSkills={childSkills}
              level={level}
              effects={effects}
              iconBackground={iconBackground}
              nested
            />
          ))}
        </div>
      )}
    </div>
  );
}

function LevelSlider({
  label,
  ariaLabel,
  value,
  max,
  onChange,
}: LevelSliderProps) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-24 shrink-0 text-sm font-semibold tabular-nums">
        {label}
      </span>

      <Slider
        min={1}
        max={max}
        step={1}
        value={[
          value,
        ]}
        onValueChange={([next]) => onChange(next)}
        aria-label={ariaLabel}
      />
    </div>
  );
}

function UnlockSwitch({ label, checked, onChange }: UnlockSwitchProps) {
  const id = useId();

  return (
    <label htmlFor={id} className="flex items-center gap-2 text-sm">
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
      {label}
    </label>
  );
}

export function StudentSkillsPanel({
  skills,
  effects,
  attackType,
}: StudentSkillsView & {
  attackType: AttackType;
}) {
  const t = useTranslations();

  const iconBackground = ATTACK_TYPE_COLORS[attackType] ?? "bg-slate-600";

  const forms = useMemo(
    () =>
      [
        ...new Set(skills.flatMap((s) => s.formIndices)),
      ].sort((a, b) => a - b),
    [
      skills,
    ],
  );

  const hasWeaponSkills = skills.some((s) => s.requiredWeaponGrade > 0);
  const hasGearSkills = skills.some((s) => s.requiredGearTier > 0);

  const exMaxLevel = Math.max(
    EX_SKILL_MAX_LEVEL,
    ...skills.filter((s) => s.type === "EX").map((s) => s.maxLevel),
  );

  const [form, setForm] = useState(forms[0] ?? 0);

  const [unlocks, setUnlocks] = useState<Unlocks>({
    weapon: true,
    gear: true,
  });

  const [exLevel, setExLevel] = useState(EX_SKILL_MAX_LEVEL);
  const [skillLevel, setSkillLevel] = useState(SKILL_MAX_LEVEL);

  const shown = visibleSkills(skills, form, unlocks);
  const shownIds = new Set(shown.map((s) => s.id));

  const topLevel = shown.filter(
    (s) => !s.parentId || !shownIds.has(s.parentId),
  );

  function childSkills(parent: StudentSkillView) {
    return shown.filter((s) => s.parentId === parent.id);
  }

  function level(skill: StudentSkillView) {
    return skill.type === "EX" ? exLevel : skillLevel;
  }

  function setUnlock(kind: keyof Unlocks, unlocked: boolean) {
    setUnlocks((current) => ({
      ...current,
      [kind]: unlocked,
    }));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <LevelSlider
            label={t("tools.students.detail.skills.exLevel", {
              level: exLevel,
            })}
            ariaLabel={t("tools.students.detail.skills.exLevelLabel")}
            value={exLevel}
            max={exMaxLevel}
            onChange={setExLevel}
          />

          <LevelSlider
            label={t("tools.students.detail.skills.skillLevel", {
              level: skillLevel,
            })}
            ariaLabel={t("tools.students.detail.skills.skillLevelLabel")}
            value={skillLevel}
            max={SKILL_MAX_LEVEL}
            onChange={setSkillLevel}
          />
        </div>

        {exMaxLevel > EX_SKILL_MAX_LEVEL && (
          <p className="text-muted-foreground text-xs">
            {t("tools.students.detail.skills.exLevelEngrave", {
              level: exMaxLevel,
            })}
          </p>
        )}

        {(forms.length > 1 || hasWeaponSkills || hasGearSkills) && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {forms.length > 1 && (
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                value={String(form)}
                onValueChange={(value) => value && setForm(Number(value))}
                aria-label={t("tools.students.detail.skills.stance")}
              >
                {forms.map((f) => (
                  <ToggleGroupItem key={f} value={String(f)}>
                    {t("tools.students.detail.skills.stanceOption", {
                      index: f + 1,
                    })}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            )}

            {hasWeaponSkills && (
              <UnlockSwitch
                label={t("tools.students.detail.skills.exclusiveWeapon")}
                checked={unlocks.weapon}
                onChange={(weapon) => setUnlock("weapon", weapon)}
              />
            )}

            {hasGearSkills && (
              <UnlockSwitch
                label={t("tools.students.detail.skills.bondGear")}
                checked={unlocks.gear}
                onChange={(gear) => setUnlock("gear", gear)}
              />
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        {topLevel.map((skill) => (
          <SkillCard
            key={skill.id}
            skill={skill}
            childSkills={childSkills}
            level={level}
            effects={effects}
            iconBackground={iconBackground}
          />
        ))}
      </div>

      {skills.some((s) => s.isFallback) && (
        <p className="text-muted-foreground text-xs">
          {t("tools.students.detail.skills.fallback")}
        </p>
      )}
    </div>
  );
}
