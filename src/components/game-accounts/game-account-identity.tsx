import { GameAccountTile } from "@/components/game-accounts/game-account-tile";
import type { GameAccountFields } from "@/lib/game-accounts/groups";
import { GAME_SERVER_NAMES } from "@/lib/types";
import { cn } from "@/lib/utils";

type GameAccountIdentityProps = {
  account: GameAccountFields;
  className?: string;
};

export function gameAccountDetail({
  gameServer,
  friendCode,
}: Pick<GameAccountFields, "gameServer" | "friendCode">) {
  return [
    GAME_SERVER_NAMES[gameServer],
    friendCode,
  ]
    .filter(Boolean)
    .join(" / ");
}

export function GameAccountIdentity({
  account,
  className,
}: GameAccountIdentityProps) {
  return (
    <span className={cn("flex min-w-0 items-center gap-3", className)}>
      <GameAccountTile account={account} className="ml-1" />

      <span className="flex min-w-0 flex-col text-left leading-tight">
        <span className="truncate font-medium">{account.name}</span>

        <span className="truncate text-xs text-muted-foreground">
          {gameAccountDetail(account)}
        </span>
      </span>
    </span>
  );
}
