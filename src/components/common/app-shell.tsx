"use client";

import type { PropsWithChildren } from "react";
import { AnalyticsConsentBanner } from "@/components/common/analytics-consent";
import { AppMain } from "@/components/common/app-main";
import { AppSidebar } from "@/components/common/app-sidebar";
import { SignInTracker } from "@/components/common/sign-in-tracker";
import { TheFooter } from "@/components/common/the-footer";
import { InsetHeader } from "@/components/common/the-header";
import { AppBreadcrumbsProvider } from "@/components/providers/app-breadcrumbs-provider";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type AppShellProps = PropsWithChildren<{
  commitHash: string;
}>;

export function AppShell({ children, commitHash }: AppShellProps) {
  const pathname = usePathname();
  const isPlanaAi = pathname.startsWith("/plana-ai");

  // Student profiles pin their hero below the header, so the header has to
  // stay put as well.
  const isStudentProfile = /^\/students\/[^/]+$/.test(pathname);

  return (
    <AppBreadcrumbsProvider>
      <SidebarProvider className={cn(isPlanaAi && "h-svh overflow-hidden")}>
        <AppSidebar />

        <SidebarInset
          className={cn(
            isPlanaAi && "flex min-h-0 flex-1 flex-col overflow-hidden",
          )}
        >
          <InsetHeader sticky={isStudentProfile} />

          <AppMain>{children}</AppMain>

          <TheFooter commitHash={commitHash} />
        </SidebarInset>

        <AnalyticsConsentBanner />
        <SignInTracker />
      </SidebarProvider>
    </AppBreadcrumbsProvider>
  );
}
