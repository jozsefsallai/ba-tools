import { useGameAccounts } from "@/hooks/use-game-accounts";
import type { Doc } from "~convex/dataModel";

export function useGiftInventoryTarget(
  inventories: Doc<"giftInventory">[] | undefined,
  picked: string | null,
) {
  const { accounts } = useGameAccounts();

  const legacyInventories =
    inventories?.filter(({ gameAccountId }) => !gameAccountId) ?? [];

  const options = [
    ...(accounts ?? []),
    ...legacyInventories,
  ];

  const isLoading = !accounts || !inventories;
  const onlyOption = options.length === 1 ? options[0]._id : null;
  const targetId = isLoading ? null : (picked ?? onlyOption);

  const account = accounts?.find(({ _id }) => _id === targetId);

  const inventory = account
    ? inventories?.find(({ gameAccountId }) => gameAccountId === account._id)
    : legacyInventories.find(({ _id }) => _id === targetId);

  return {
    isLoading,
    accounts: accounts ?? [],
    legacyInventories,
    account,
    inventory,
  };
}
