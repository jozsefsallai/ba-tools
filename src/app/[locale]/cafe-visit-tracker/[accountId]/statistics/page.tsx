import { CafeStatisticsView } from "@/app/[locale]/cafe-visit-tracker/_components/statistics-view";
import type { Id } from "~convex/dataModel";

type CafeStatisticsPageProps = {
  params: Promise<{
    accountId: string;
  }>;
};

export default async function CafeStatisticsPage({
  params,
}: CafeStatisticsPageProps) {
  const { accountId } = await params;

  return <CafeStatisticsView accountId={accountId as Id<"cafeAccount">} />;
}
