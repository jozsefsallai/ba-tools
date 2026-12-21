import { CafeFurnitureView } from "@/app/[locale]/cafe-visit-tracker/_components/furniture-view";
import { getInteractiveFurniture } from "@/lib/data/furniture.server";
import type { Id } from "~convex/dataModel";

type CafeFurniturePageProps = {
  params: Promise<{
    accountId: string;
  }>;
};

export default async function CafeFurniturePage({
  params,
}: CafeFurniturePageProps) {
  const [{ accountId }, furniture] = await Promise.all([
    params,
    getInteractiveFurniture(),
  ]);

  return (
    <CafeFurnitureView
      accountId={accountId as Id<"cafeAccount">}
      furniture={furniture}
    />
  );
}
