import { getLocale } from "next-intl/server";
import { GameAccountsManager } from "@/app/[locale]/user/game-accounts/_components/game-accounts-manager";
import { getCardMetadata } from "@/lib/og-metadata.server";

export async function generateMetadata() {
  return getCardMetadata("user-game-accounts", await getLocale());
}

export default function GameAccountsPage() {
  return <GameAccountsManager />;
}
