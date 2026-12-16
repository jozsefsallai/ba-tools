import { auth } from "@clerk/nextjs/server";
import { getLocale } from "next-intl/server";
import { AttackStatistics } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/attack-statistics";
import { getCardMetadata } from "@/lib/og-metadata.server";

export async function generateMetadata() {
  return getCardMetadata("pvp-seasonId-statistics", await getLocale());
}

export default async function PVPAttackStatisticsPage() {
  await auth.protect();

  return <AttackStatistics />;
}
