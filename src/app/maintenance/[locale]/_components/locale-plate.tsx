"use client";

import { useLocale } from "next-intl";
import { ScenePlate } from "@/app/maintenance/[locale]/_components/scene-plate";
import type { SupportedLocale } from "@/i18n/constants";
import { usePathname, useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics/posthog.client";

const LOCALE_NAMES: Record<SupportedLocale, string> = {
  en: "English",
  ja: "日本語",
};

export function LocalePlate() {
  const locale = useLocale();
  const otherLocale: SupportedLocale = locale === "ja" ? "en" : "ja";

  const router = useRouter();

  const pathname = usePathname();

  function switchLocale() {
    track("locale_changed", {
      from: locale,
      to: otherLocale,
    });

    const { search, hash } = window.location;

    router.replace(`${pathname}${search}${hash}`, {
      locale: otherLocale,
    });
  }

  return (
    <ScenePlate lang={otherLocale} onClick={switchLocale}>
      {LOCALE_NAMES[otherLocale]}
    </ScenePlate>
  );
}
