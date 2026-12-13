import Image, { type StaticImageData } from "next/image";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { LessonsTable } from "@/app/[locale]/bond/_components/lessons-table";
import giftAdoredImage from "@/assets/images/gift_adored.png";
import giftLikedImage from "@/assets/images/gift_liked.png";
import giftLovedImage from "@/assets/images/gift_loved.png";
import giftNormalImage from "@/assets/images/gift_normal.png";
import headpatImage from "@/assets/images/headpat.png";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  EXP_VALUES,
  type ExpSource,
  emptyBreakdown,
  getOptimalBreakdown,
  padExp,
  type RemainingExpBreakdown,
} from "@/lib/bond/progress";
import { cn } from "@/lib/utils";

const ALL_BREAKDOWN_KEYS = Object.keys(EXP_VALUES) as ExpSource[];

const BREAKDOWN_ITEMS = [
  {
    source: "headpats",
    image: headpatImage,
    labelKey: "tools.bond.remaining.headpats",
  },
  {
    source: "likedSSRGifts",
    image: giftLikedImage,
    labelKey: "tools.bond.remaining.likedSSR",
  },
  {
    source: "lovedSSRGifts",
    image: giftLovedImage,
    labelKey: "tools.bond.remaining.lovedSSR",
  },
  {
    source: "adoredSSRGifts",
    image: giftAdoredImage,
    labelKey: "tools.bond.remaining.adoredSSR",
  },
  {
    source: "normalSRGifts",
    image: giftNormalImage,
    labelKey: "tools.bond.remaining.normalSR",
  },
  {
    source: "likedSRGifts",
    image: giftLikedImage,
    labelKey: "tools.bond.remaining.likedSR",
  },
  {
    source: "lovedSRGifts",
    image: giftLovedImage,
    labelKey: "tools.bond.remaining.lovedSR",
  },
  {
    source: "adoredSRGifts",
    image: giftAdoredImage,
    labelKey: "tools.bond.remaining.adoredSR",
  },
] as const satisfies readonly BreakdownItemConfig[];

export type RemainingExpBreakdownCardProps = {
  currentBond: string;
  targetBond: string | null;
  expNeeded: number;
  breakdown: RemainingExpBreakdown;
};

type WastedEXPResult = {
  hasWastedEXP: boolean;
  wastedEXPMap: RemainingExpBreakdown;
};

type BreakdownItemConfig = {
  source: ExpSource;
  image: StaticImageData;
  labelKey: string;
};

type BreakdownGridProps = {
  counts: RemainingExpBreakdown;
  wasted?: RemainingExpBreakdown;
};

type BreakdownItemProps = {
  image: string | StaticImageData;
  label: string;
  count: number;
  wasted: number;
};

function BreakdownItem({ image, label, count, wasted }: BreakdownItemProps) {
  const t = useTranslations();

  return (
    <div
      className={cn("flex flex-col items-center gap-1", {
        "grayscale opacity-50": count <= 0,
      })}
    >
      <Image src={image} className="size-9" alt={label} />

      <span className="text-xs font-semibold">{label}</span>

      <span className="text-lg font-bold">{count || "N/A"}</span>

      {wasted > 0 && (
        <span className="text-xs text-muted-foreground">
          {t("tools.bond.remaining.wasted", {
            wasted,
          })}
        </span>
      )}
    </div>
  );
}

function BreakdownGrid({ counts, wasted }: BreakdownGridProps) {
  const t = useTranslations();

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 grid-rows-4 md:grid-rows-2 gap-4">
      {BREAKDOWN_ITEMS.map(({ source, image, labelKey }) => (
        <BreakdownItem
          key={source}
          image={image}
          label={t(labelKey)}
          count={counts[source]}
          wasted={wasted?.[source] ?? 0}
        />
      ))}
    </div>
  );
}

export function RemainingExpBreakdownCard({
  currentBond,
  targetBond,
  expNeeded,
  breakdown,
}: RemainingExpBreakdownCardProps) {
  const t = useTranslations();

  const [excludeSSRGifts, setExcludeSSRGifts] = useState(false);

  const wastedEXP = useMemo<WastedEXPResult>(() => {
    const result: WastedEXPResult = {
      hasWastedEXP: false,
      wastedEXPMap: emptyBreakdown(),
    };

    for (const key of ALL_BREAKDOWN_KEYS) {
      const totalExp = breakdown[key] * EXP_VALUES[key];

      if (totalExp >= expNeeded) {
        result.hasWastedEXP = true;
        result.wastedEXPMap[key] = totalExp - expNeeded;
      }
    }

    return result;
  }, [
    expNeeded,
    breakdown,
  ]);

  const paddedExp = padExp(expNeeded);

  const optimalBreakdown = useMemo<RemainingExpBreakdown>(
    () =>
      getOptimalBreakdown(
        paddedExp,
        ALL_BREAKDOWN_KEYS.filter((key) => breakdown[key] > 0),
        excludeSSRGifts,
      ),
    [
      breakdown,
      paddedExp,
      excludeSSRGifts,
    ],
  );

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>
          {t("tools.bond.remaining.title", {
            targetBond: targetBond ?? "",
            expNeeded,
          })}
        </CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col gap-6">
        <div className="text-xs text-muted-foreground">
          {t.rich("tools.bond.remaining.description", {
            strong: (children) => <strong>{children}</strong>,
            currentBond,
            targetBond: targetBond ?? "",
          })}
        </div>

        <BreakdownGrid counts={breakdown} wasted={wastedEXP.wastedEXPMap} />

        {wastedEXP.hasWastedEXP && <Separator />}

        {wastedEXP.hasWastedEXP && (
          <div className="flex flex-col gap-4">
            <div className="font-semibold">
              {t("tools.bond.remaining.optimal")}
            </div>

            <div className="flex items-center gap-2">
              <Switch
                id="exclude-ssr-gifts"
                checked={excludeSSRGifts}
                onCheckedChange={setExcludeSSRGifts}
              />

              <Label htmlFor="exclude-ssr-gifts">
                {t("tools.bond.remaining.excludeSSR")}
              </Label>
            </div>

            <BreakdownGrid counts={optimalBreakdown} />

            {paddedExp > expNeeded && (
              <div className="text-xs text-muted-foreground">
                {t("tools.bond.remaining.optimalNote", {
                  paddedExp,
                })}
              </div>
            )}
          </div>
        )}

        <Separator />

        <LessonsTable exp={expNeeded} />
      </CardContent>
    </Card>
  );
}
