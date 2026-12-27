import { getLocale } from "next-intl/server";
import { SharedLayout } from "@/app/[locale]/cafe-planner/[id]/_components/shared-layout";
import { getCardMetadata } from "@/lib/og-metadata.server";

type PageParams = {
  id: string;
};

type SharedLayoutPageProps = {
  params: Promise<PageParams>;
};

export async function generateMetadata() {
  return getCardMetadata("cafe-planner", await getLocale());
}

export default async function SharedLayoutPage({
  params,
}: SharedLayoutPageProps) {
  const { id } = await params;

  return <SharedLayout id={id} />;
}
