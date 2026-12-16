import { auth } from "@clerk/nextjs/server";
import { getLocale } from "next-intl/server";
import { OverviewStatistics } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/overview-statistics";
import { getCardMetadata } from "@/lib/og-metadata.server";

export async function generateMetadata() {
  return getCardMetadata("pvp-seasonId-statistics", await getLocale());
}

export default async function PVPOverviewStatisticsPage() {
  await auth.protect();

  return <OverviewStatistics />;
}
