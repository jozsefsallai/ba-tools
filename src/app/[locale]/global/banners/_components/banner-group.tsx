import { format } from "date-fns";
import { getTranslations } from "next-intl/server";
import { BannerItem } from "@/app/[locale]/global/banners/_components/banner-item";
import type { PublicGameBanner } from "@/app/[locale]/global/banners/types";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatBannerDistance } from "@/lib/game-banners";
import { cn } from "@/lib/utils";

const DAY_MS = 1000 * 60 * 60 * 24;

const DATE_FORMAT = "MMM d, yyyy";

export type BannerGroupProps = {
  dates: [
    number,
    number,
  ];
  banners: PublicGameBanner[];
};

export async function BannerGroup({ dates, banners }: BannerGroupProps) {
  const t = await getTranslations();

  const [startDate, endDate] = dates;

  const now = Date.now();
  const isCurrent = startDate <= now && now <= endDate;

  const distance = formatBannerDistance(
    t,
    Math.ceil((startDate - now) / DAY_MS),
  );

  const durationDays = Math.ceil((endDate - startDate) / DAY_MS);

  const forDaysRich = t.rich("static.banners.group.forDays", {
    strong: (chunks) => <strong>{chunks}</strong>,
    count: durationDays,
  });

  const sortedBanners = [
    ...banners,
  ].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  return (
    <Card
      className={cn("bg-card/60", {
        "ring-4 ring-yellow-400/40": isCurrent,
      })}
    >
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-4">
          <div className="text-sm md:text-lg">
            {format(new Date(startDate), DATE_FORMAT)} -{" "}
            {format(new Date(endDate), DATE_FORMAT)}
          </div>

          <div className="text-sm md:text-base text-muted-foreground">
            {distance}
          </div>
        </CardTitle>
      </CardHeader>

      <CardContent className="flex-1">
        <div className="flex flex-col gap-4">
          {sortedBanners.map((banner) => (
            <BannerItem key={banner.id} banner={banner} />
          ))}
        </div>
      </CardContent>

      <CardFooter className="flex-col md:flex-row text-sm text-muted-foreground justify-between">
        {isCurrent && (
          <div className="text-yellow-400 font-bold">
            {banners.length === 1
              ? t("static.banners.group.currentBanner")
              : t("static.banners.group.currentBanners")}
          </div>
        )}

        {!isCurrent && <div />}

        <div>
          {banners.length === 1
            ? t("static.banners.group.bannerLasts")
            : t("static.banners.group.bannersLast")}{" "}
          {forDaysRich}
        </div>
      </CardFooter>
    </Card>
  );
}
