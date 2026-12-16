import { auth } from "@clerk/nextjs/server";
import { getLocale } from "next-intl/server";
import { HiddenTeamStatistics } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/hidden-team-statistics";
import { getCardMetadata } from "@/lib/og-metadata.server";

export async function generateMetadata() {
  return getCardMetadata("pvp-seasonId-statistics", await getLocale());
}

export default async function PVPHiddenTeamStatisticsPage() {
  await auth.protect();

  return <HiddenTeamStatistics />;
}
