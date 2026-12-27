import { getLocale } from "next-intl/server";
import { CafePlanner } from "@/app/[locale]/cafe-planner/_components/cafe-planner";
import { getCardMetadata } from "@/lib/og-metadata.server";

export async function generateMetadata() {
  return getCardMetadata("cafe-planner", await getLocale());
}

export default function CafePlannerPage() {
  return <CafePlanner />;
}
