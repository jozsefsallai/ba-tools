import { getLocale } from "next-intl/server";
import { Migration } from "@/app/[locale]/user/game-accounts/_components/migration";
import { getCardMetadata } from "@/lib/og-metadata.server";

export async function generateMetadata() {
  return getCardMetadata("user-game-accounts", await getLocale());
}

export default function MigrateGameAccountsPage() {
  return <Migration />;
}
