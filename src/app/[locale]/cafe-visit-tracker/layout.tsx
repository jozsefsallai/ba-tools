import { getLocale } from "next-intl/server";
import type { PropsWithChildren } from "react";
import { CafeSignedOut } from "@/app/[locale]/cafe-visit-tracker/_components/signed-out";
import { SignedInOnly } from "@/components/auth/signed-out-tool-view";
import { getCardMetadata } from "@/lib/og-metadata.server";

export async function generateMetadata() {
  return getCardMetadata("user-cafe-visits", await getLocale());
}

export default function CafeVisitTrackerLayout({
  children,
}: PropsWithChildren) {
  return (
    <SignedInOnly signedOut={<CafeSignedOut />}>
      <div className="mx-auto w-full min-w-0 max-w-[1400px]">{children}</div>
    </SignedInOnly>
  );
}
