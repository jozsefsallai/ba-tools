import type { PropsWithChildren } from "react";
import { StatisticsShell } from "@/app/[locale]/pvp/[seasonId]/statistics/_components/statistics-shell";
import type { Id } from "~convex/dataModel";

export default async function PVPStatisticsLayout({
  children,
  params,
}: PropsWithChildren<{
  params: Promise<{
    seasonId: string;
  }>;
}>) {
  const { seasonId } = await params;

  return (
    <StatisticsShell seasonId={seasonId as Id<"pvpSeason">}>
      {children}
    </StatisticsShell>
  );
}
