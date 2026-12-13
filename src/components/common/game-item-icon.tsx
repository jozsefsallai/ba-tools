import { buildGameItemIconUrl } from "@/lib/url";
import { cn } from "@/lib/utils";
import type { ItemRarity } from "~prisma";

const RARITY_TILES: Record<ItemRarity, string> = {
  N: "bg-gradient-to-b from-slate-100 to-slate-300",
  R: "bg-gradient-to-b from-sky-100 to-sky-300",
  SR: "bg-gradient-to-b from-amber-50 to-amber-200",
  SSR: "bg-gradient-to-b from-fuchsia-100 to-purple-300",
};

type GameItemIconProps = {
  iconName: string;
  rarity: ItemRarity;
  alt: string;
  className?: string;
};

/** A game item's icon on its rarity tile. */
export function GameItemIcon({
  iconName,
  rarity,
  alt,
  className,
}: GameItemIconProps) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-md p-0.5",
        RARITY_TILES[rarity],
        className,
      )}
    >
      <img
        src={buildGameItemIconUrl(iconName)}
        alt={alt}
        className="size-full object-contain"
        loading="lazy"
      />
    </span>
  );
}
