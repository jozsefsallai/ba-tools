import type { EngraveStatType } from "@/lib/game-data/contract";

export const ENGRAVE_EX_STEP = 46;

const PERCENT_SCALE = 100;

const FLAT_STATS = new Set<EngraveStatType>([
  "MaxHP_Base",
  "AttackPower_Base",
  "DefensePower_Base",
  "HealPower_Base",
  "DodgePoint_Base",
  "RegenCost_Base",
]);

const STAT_ORDER: EngraveStat[] = [
  "MaxHP",
  "AttackPower",
  "DefensePower",
  "HealPower",
  "DodgePoint",
  "RegenCost",
  "HealRate",
  "EnhanceExDamageRate",
  "EnhanceBasicsDamageRate",
  "AddDamageRatioSynergyBulletType",
  "AddStreetTerrainFactor",
  "AddOutdoorTerrainFactor",
  "AddIndoorTerrainFactor",
  "ReduceResistDamagedRate",
  "ExtendBuffDuration",
  "ExtendDebuffDuration",
  "ExtendCrowdControlDuration",
  "AddSummonedObstacleDamagedRatio",
];

type StatName<T extends string> = T extends `${infer Name}_${string}`
  ? Name
  : never;

export type EngraveStat = StatName<EngraveStatType>;

export type EngraveBonusView = {
  stat: EngraveStat;
  unit: "flat" | "percent";
  value: number;
};

export type EngraveMaterial = {
  itemId: number;
  amount: number;
};

export type EngraveStepAmounts = {
  bonuses: EngraveBonusView[];
  credits: number;
  materials: EngraveMaterial[];
};

export function toEngraveBonus(
  type: EngraveStatType,
  value: number,
): EngraveBonusView {
  const stat = type.slice(0, type.lastIndexOf("_")) as EngraveStat;

  return FLAT_STATS.has(type)
    ? {
        stat,
        unit: "flat",
        value,
      }
    : {
        stat,
        unit: "percent",
        value: value / PERCENT_SCALE,
      };
}

function compareBonuses(a: EngraveBonusView, b: EngraveBonusView) {
  return (
    STAT_ORDER.indexOf(a.stat) - STAT_ORDER.indexOf(b.stat) ||
    a.unit.localeCompare(b.unit)
  );
}

export function sumEngraveSteps(
  steps: EngraveStepAmounts[],
): EngraveStepAmounts {
  const bonuses = new Map<string, EngraveBonusView>();
  const materials = new Map<number, number>();

  let credits = 0;

  for (const step of steps) {
    credits += step.credits;

    for (const { itemId, amount } of step.materials) {
      materials.set(itemId, (materials.get(itemId) ?? 0) + amount);
    }

    for (const bonus of step.bonuses) {
      const key = `${bonus.stat}:${bonus.unit}`;
      const sum = (bonuses.get(key)?.value ?? 0) + bonus.value;

      bonuses.set(key, {
        ...bonus,
        value: Math.round(sum * PERCENT_SCALE) / PERCENT_SCALE,
      });
    }
  }

  return {
    bonuses: [
      ...bonuses.values(),
    ].sort(compareBonuses),
    credits,
    materials: [
      ...materials,
    ].map(([itemId, amount]) => ({
      itemId,
      amount,
    })),
  };
}
