import { useTranslations } from "next-intl";
import { useGameAccounts } from "@/hooks/use-game-accounts";
import { GAME_SERVER_NAMES } from "@/lib/types";
import type { Doc } from "~convex/dataModel";

export function useGiftInventoryLabel() {
  const t = useTranslations();

  const { accounts } = useGameAccounts();

  return ({
    name,
    gameAccountId,
  }: Pick<Doc<"giftInventory">, "name" | "gameAccountId">) => {
    const label = name ?? t("tools.bond.inventory.select.unnamed");
    const account = accounts?.find(({ _id }) => _id === gameAccountId);

    // Accounts on different servers often have the same name
    return account
      ? `${label} / ${GAME_SERVER_NAMES[account.gameServer]}`
      : label;
  };
}
