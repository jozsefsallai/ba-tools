import type { ReactNode } from "react";
import { CafeAccountShell } from "@/app/[locale]/cafe-visit-tracker/_components/account-shell";
import type { Id } from "~convex/dataModel";

type CafeAccountLayoutProps = {
  children: ReactNode;
  params: Promise<{
    accountId: string;
  }>;
};

export default async function CafeAccountLayout({
  children,
  params,
}: CafeAccountLayoutProps) {
  const { accountId } = await params;

  return (
    <CafeAccountShell accountId={accountId as Id<"cafeAccount">}>
      {children}
    </CafeAccountShell>
  );
}
