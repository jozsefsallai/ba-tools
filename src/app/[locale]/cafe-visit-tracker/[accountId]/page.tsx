import { CafeVisitsView } from "@/app/[locale]/cafe-visit-tracker/_components/visits-view";
import type { Id } from "~convex/dataModel";

type CafeAccountPageProps = {
  params: Promise<{
    accountId: string;
  }>;
};

export default async function CafeAccountPage({
  params,
}: CafeAccountPageProps) {
  const { accountId } = await params;

  return <CafeVisitsView accountId={accountId as Id<"cafeAccount">} />;
}
