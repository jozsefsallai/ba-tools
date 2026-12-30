"use client";

import { useTranslations } from "next-intl";
import { NotFoundView } from "@/components/common/not-found-view";
import { Link } from "@/i18n/navigation";
import { getPlanaLabels } from "@/lib/plana-labels";

export function LocaleNotFoundView() {
  const t = useTranslations();

  return (
    <NotFoundView
      LinkComponent={Link}
      code={t("common.notFound.code")}
      description={t("common.notFound.description")}
      homeLabel={t("common.notFound.home")}
      planaLabels={getPlanaLabels(t)}
      quote={t("common.notFound.quote")}
      title={t("common.notFound.title")}
    />
  );
}
