import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import type { PropsWithChildren } from "react";
import nexonFootballGothic from "@/app/_fonts/nexon-football-gothic";
import notoSans from "@/app/_fonts/noto-sans";
import notoSansJP from "@/app/_fonts/noto-sans-jp";
import outfit from "@/app/_fonts/outfit";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { ThemedClerkProvider } from "@/components/providers/themed-clerk-provider";
import { routing } from "@/i18n/routing";

import "../../globals.css";

// The page is served at the URL the visitor asked for, so no copy of it may be
// cached there.
export const dynamic = "force-dynamic";

type MaintenanceLayoutProps = PropsWithChildren<{
  params: Promise<{
    locale: string;
  }>;
}>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();

  return {
    title: t("common.sharing.title", {
      title: t("common.maintenance.title"),
      appName: t("common.appName"),
    }),
    description: t("common.maintenance.description"),
  };
}

export default async function MaintenanceLayout({
  children,
  params,
}: MaintenanceLayoutProps) {
  const { locale: localeParam } = await params;

  if (!hasLocale(routing.locales, localeParam)) {
    notFound();
  }

  return (
    <html
      lang={await getLocale()}
      className={`h-full ${outfit.variable} ${notoSansJP.variable}`}
      suppressHydrationWarning
    >
      <body
        className={`${nexonFootballGothic.variable} ${notoSans.variable} antialiased h-full`}
      >
        <NextIntlClientProvider>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <ThemedClerkProvider>{children}</ThemedClerkProvider>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
