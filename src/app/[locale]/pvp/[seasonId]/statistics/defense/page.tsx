import { auth } from "@clerk/nextjs/server";
import { getLocale } from "next-intl/server";
import { DefenseStatistics } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/defense-statistics";
import { getCardMetadata } from "@/lib/og-metadata.server";

export async function generateMetadata() {
  return getCardMetadata("pvp-seasonId-statistics", await getLocale());
}

export default async function PVPDefenseStatisticsPage() {
  await auth.protect();

  return <DefenseStatistics />;
}
