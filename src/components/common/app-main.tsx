"use client";

import { useLocale } from "next-intl";
import type { PropsWithChildren } from "react";
import { JapaneseTranslationNotice } from "@/components/common/japanese-translation-notice";
import { usePathname } from "@/i18n/navigation";
import { getFullHeightLayout } from "@/lib/full-height-pages";
import { cn } from "@/lib/utils";

const LAYOUT_CLASS = {
  always: "min-h-0 overflow-hidden",
  wide: "gap-6 p-4 lg:min-h-0 lg:overflow-hidden",
  page: "gap-6 p-4",
} as const;

export function AppMain({ children }: PropsWithChildren) {
  const locale = useLocale();

  const pathname = usePathname();
  const isPlanaAi = pathname.startsWith("/plana-ai");
  const fullHeight = getFullHeightLayout(pathname);

  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 flex-col",
        LAYOUT_CLASS[fullHeight ?? "page"],
      )}
    >
      {children}

      {locale === "ja" && !isPlanaAi ? (
        <JapaneseTranslationNotice
          className={cn(fullHeight === "wide" && "lg:hidden")}
        />
      ) : null}
    </div>
  );
}
