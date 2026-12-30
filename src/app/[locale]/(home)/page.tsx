import checkMobile from "ismobilejs";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";

import { AboutNote } from "@/app/[locale]/(home)/_components/about-note";
import { LatestUpdate } from "@/app/[locale]/(home)/_components/latest-update";
import { TodayBoard } from "@/app/[locale]/(home)/_components/today-board";
import { ToolDirectory } from "@/app/[locale]/(home)/_components/tool-directory";
import { Plana } from "@/components/plana";
import { getCardMetadata } from "@/lib/og-metadata.server";
import { getPlanaLabels } from "@/lib/plana-labels";

export async function generateMetadata() {
  return getCardMetadata("home", await getLocale());
}

export default async function Home() {
  const headerStore = await headers();
  const userAgent = headerStore.get("user-agent");

  const isMobile = !!userAgent && checkMobile(userAgent).any;

  const t = await getTranslations();

  return (
    <article className="mx-auto flex w-full max-w-5xl flex-col gap-8 pb-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{t("static.home.greeting")}</h1>

        <p className="text-muted-foreground">
          {t.rich("static.home.intro", {
            strong: (children) => (
              <strong className="text-foreground">{children}</strong>
            ),
          })}
        </p>
      </header>

      <TodayBoard />

      <ToolDirectory />

      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <LatestUpdate />
        <AboutNote showPlanaLink={isMobile} />
      </div>

      {!isMobile && <Plana labels={getPlanaLabels(t)} />}
    </article>
  );
}
