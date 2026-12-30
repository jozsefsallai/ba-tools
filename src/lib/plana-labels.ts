import type { useTranslations } from "next-intl";

export type PlanaLabels = {
  headpat: string;
  leftCheek: string;
  rightCheek: string;
};

export function getPlanaLabels(
  t: ReturnType<typeof useTranslations<never>>,
): PlanaLabels {
  return {
    headpat: t("common.plana.headpat"),
    leftCheek: t("common.plana.pinchLeftCheek"),
    rightCheek: t("common.plana.pinchRightCheek"),
  };
}
