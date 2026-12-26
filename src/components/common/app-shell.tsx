"use client";

import type { PropsWithChildren } from "react";
import { AnalyticsConsentBanner } from "@/components/common/analytics-consent";
import { AppMain } from "@/components/common/app-main";
import { AppSidebar } from "@/components/common/app-sidebar";
import { SignInTracker } from "@/components/common/sign-in-tracker";
import { TheFooter } from "@/components/common/the-footer";
import { InsetHeader } from "@/components/common/the-header";
import { GameAccountsIntro } from "@/components/game-accounts/game-accounts-intro";
import { AppBreadcrumbsProvider } from "@/components/providers/app-breadcrumbs-provider";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { usePathname } from "@/i18n/navigation";
import { getFullHeightLayout } from "@/lib/full-height-pages";
import { cn } from "@/lib/utils";

const PROVIDER_CLASS = {
  always: "h-svh overflow-hidden",
  wide: "lg:h-svh lg:overflow-hidden",
} as const;

const INSET_CLASS = {
  always: "flex min-h-0 flex-1 flex-col overflow-hidden",
  wide: "lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:overflow-hidden",
} as const;

type AppShellProps = PropsWithChildren<{
  commitHash: string;
}>;

export function AppShell({ children, commitHash }: AppShellProps) {
  const pathname = usePathname();
  const fullHeight = getFullHeightLayout(pathname);

  // Student profiles pin their hero below the header, so the header has to
  // stay put as well.
  const isStudentProfile = /^\/students\/[^/]+$/.test(pathname);

  return (
    <AppBreadcrumbsProvider>
      <SidebarProvider className={cn(fullHeight && PROVIDER_CLASS[fullHeight])}>
        <AppSidebar />

        <SidebarInset className={cn(fullHeight && INSET_CLASS[fullHeight])}>
          <InsetHeader sticky={isStudentProfile} />

          <AppMain>{children}</AppMain>

          <TheFooter commitHash={commitHash} />
        </SidebarInset>

        <AnalyticsConsentBanner />
        <SignInTracker />
        <GameAccountsIntro />
      </SidebarProvider>
    </AppBreadcrumbsProvider>
  );
}
