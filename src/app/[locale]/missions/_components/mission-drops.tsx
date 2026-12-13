import { useTranslations } from "next-intl";
import { GameItemIcon } from "@/components/common/game-item-icon";
import type { GameItemSummary } from "@/lib/data/game-items.server";
import type {
  MissionRewardData,
  MissionRewardTag,
} from "@/lib/game-data/contract";
import { gameItemKey } from "@/lib/game-items";

const TAG_ORDER: MissionRewardTag[] = [
  "Default",
  "Rare",
  "FirstClear",
  "ThreeStar",
];

type MissionDropsProps = {
  rewards: MissionRewardData[];
  items: Map<string, GameItemSummary>;
  locale: string;
};

type DropRowProps = Omit<MissionDropsProps, "rewards"> & {
  group: MissionRewardData[];
};

export function dropDisplay(
  reward: Pick<MissionRewardData, "parcelType" | "parcelId">,
  items: Map<string, GameItemSummary>,
  locale: string,
  pyroxene: string,
) {
  if (reward.parcelType === "Currency") {
    return {
      iconName: "Currency_Icon_Gem",
      name: pyroxene,
      rarity: "R" as const,
    };
  }

  const item = items.get(gameItemKey(reward.parcelType, reward.parcelId));

  if (!item) {
    return null;
  }

  return {
    iconName: item.iconName,
    rarity: item.rarity,
    name: localizedItemName(item, locale) ?? String(reward.parcelId),
  };
}

function localizedItemName(item: GameItemSummary, locale: string) {
  return locale === "ja"
    ? (item.nameJP ?? item.name)
    : (item.name ?? item.nameJP);
}

export function percent(probability: number) {
  return `${Math.trunc(Number((probability * 10_000).toFixed(6))) / 100}%`;
}

export function MissionDrops({ rewards, items, locale }: MissionDropsProps) {
  const t = useTranslations();

  return (
    <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-4">
      {TAG_ORDER.map((tag) => {
        const groups = groupByItem(rewards.filter((r) => r.tag === tag));

        if (groups.length === 0) {
          return null;
        }

        return (
          <div key={tag} className="flex flex-col gap-1.5">
            <h3 className="text-muted-foreground text-sm font-medium">
              {t(`tools.missions.drops.${tag}`)}
            </h3>

            <ul className="divide-y rounded-lg border">
              {groups.map((group) => (
                <DropRow
                  key={`${group[0].parcelType}:${group[0].parcelId}`}
                  group={group}
                  items={items}
                  locale={locale}
                />
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/** The drops of one item, in the order they come. */
function groupByItem(rewards: MissionRewardData[]) {
  const grouped = new Map<string, MissionRewardData[]>();

  for (const r of rewards) {
    const key = `${r.parcelType}:${r.parcelId}`;

    grouped.set(key, [
      ...(grouped.get(key) ?? []),
      r,
    ]);
  }

  return [
    ...grouped.values(),
  ];
}

function DropRow({ group, items, locale }: DropRowProps) {
  const t = useTranslations();

  const display = dropDisplay(
    group[0],
    items,
    locale,
    t("tools.missions.drops.pyroxene"),
  );

  const amounts = group
    .map((r) =>
      r.probability >= 1
        ? `×${r.amount}`
        : `×${r.amount} ${percent(r.probability)}`,
    )
    .join(" + ");

  return (
    <li className="flex items-center gap-3 px-3 py-1.5">
      {display && (
        <GameItemIcon
          iconName={display.iconName}
          rarity={display.rarity}
          alt=""
          className="size-10"
        />
      )}

      <span className="min-w-0 flex-1 text-sm">
        {display?.name ?? group[0].parcelId}
      </span>

      <span className="font-nexon-football-gothic shrink-0 text-right text-base tabular-nums">
        {amounts}
      </span>
    </li>
  );
}
