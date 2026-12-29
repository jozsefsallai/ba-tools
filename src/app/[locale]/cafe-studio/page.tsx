import { getLocale } from "next-intl/server";
import { CafeStudio } from "@/app/[locale]/cafe-studio/_components/cafe-studio";
import { getCardMetadata } from "@/lib/og-metadata.server";

export async function generateMetadata() {
  return getCardMetadata("cafe-studio", await getLocale());
}

export default function CafeStudioPage() {
  return <CafeStudio />;
}
