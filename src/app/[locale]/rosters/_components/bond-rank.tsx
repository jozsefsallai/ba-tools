import Image from "next/image";
import { useTranslations } from "next-intl";
import bondImage from "@/assets/images/bond.png";
import { cn } from "@/lib/utils";

type BondRankProps = {
  rank: number;
  className?: string;
};

export function BondRank({ rank, className }: BondRankProps) {
  const t = useTranslations();

  return (
    <span
      className={cn(
        "text-muted-foreground flex items-center gap-1 text-xs tabular-nums",
        className,
      )}
    >
      <Image
        src={bondImage}
        alt={t("tools.roster.rosterItemEditor.bond")}
        className="size-3.5"
      />

      {rank}
    </span>
  );
}
