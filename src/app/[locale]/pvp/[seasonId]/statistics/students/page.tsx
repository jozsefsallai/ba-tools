import { auth } from "@clerk/nextjs/server";
import { getLocale } from "next-intl/server";
import { StudentStatistics } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/student-statistics";
import { getCardMetadata } from "@/lib/og-metadata.server";

export async function generateMetadata() {
  return getCardMetadata("pvp-seasonId-statistics", await getLocale());
}

export default async function PVPStudentStatisticsPage() {
  await auth.protect();

  return <StudentStatistics />;
}
