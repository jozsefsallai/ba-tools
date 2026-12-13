import { BannerGroup } from "@/app/[locale]/global/banners/_components/banner-group";
import { BannersTooltipProvider } from "@/app/[locale]/global/banners/_components/banners-tooltip-provider";
import type { BannerGroups } from "@/app/[locale]/global/banners/types";

export type BannerListProps = {
  bannerGroups: BannerGroups;
};

export function BannerList({ bannerGroups }: BannerListProps) {
  return (
    <BannersTooltipProvider>
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-6">
        {Array.from(bannerGroups.entries()).map(([key, banners]) => {
          const dates = key
            .split(",")
            .map((part) => Number.parseInt(part, 10)) as [
            number,
            number,
          ];

          return <BannerGroup key={key} dates={dates} banners={banners} />;
        })}
      </section>
    </BannersTooltipProvider>
  );
}
