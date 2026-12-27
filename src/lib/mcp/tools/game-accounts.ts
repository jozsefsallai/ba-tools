import type { McpServer } from "@modelcontextprotocol/server";
import { convexToZodShape } from "@/lib/mcp/convex-to-zod";
import { defineTool, idInput } from "@/lib/mcp/define-tool";
import {
  gameAccountCreateDocs,
  gameAccountUpdateDocs,
} from "@/lib/mcp/field-docs";
import {
  createGameAccount,
  deleteGameAccount,
  getGameAccount,
  listGameAccounts,
  updateGameAccount,
} from "@/lib/public-api/resources/game-accounts.server";
import { gameAccountArgs, gameAccountUpdateArgs } from "~convex-lib/validators";

const gameAccountId = idInput("Game account id from `list_game_accounts`.");

export function registerGameAccountTools(server: McpServer) {
  defineTool(
    server,
    "list_game_accounts",
    {
      title: "List my game accounts",
      description:
        "The Blue Archive accounts the user plays on, each with its name, server and friend code, in the user's own order. Rosters, recruitment accounts, cafe accounts, PVP logs and gift inventories belong to one through their `gameAccountId`. If there are several and it isn't clear which one the user means, ask.",
      kind: "read",
    },
    (_input, userId) => listGameAccounts(userId),
  );

  defineTool(
    server,
    "get_game_account",
    {
      title: "Get game account",
      description:
        "One game account, with the ids of its roster, recruitment account, cafe account, gift inventory and PVP logs. `null` means that it doesn't have one yet.",
      kind: "read",
      input: {
        gameAccountId,
      },
    },
    ({ gameAccountId }, userId) => getGameAccount(userId, gameAccountId),
  );

  defineTool(
    server,
    "create_game_account",
    {
      title: "Create game account",
      description:
        "Add a game account. Then pass its id as `gameAccountId` when creating a roster, recruitment account, cafe account, PVP log or gift inventory for it.",
      kind: "create",
      input: convexToZodShape(gameAccountArgs, gameAccountCreateDocs),
    },
    (input, userId) => createGameAccount(userId, input),
  );

  defineTool(
    server,
    "update_game_account",
    {
      title: "Update game account",
      description:
        "Change a game account. Its roster, recruitment account, cafe account, PVP logs and gift inventory follow the change. Only the fields sent change.",
      kind: "update",
      input: {
        gameAccountId,
        ...convexToZodShape(gameAccountUpdateArgs, gameAccountUpdateDocs),
      },
    },
    ({ gameAccountId, ...patch }, userId) =>
      updateGameAccount(userId, gameAccountId, patch),
  );

  defineTool(
    server,
    "delete_game_account",
    {
      title: "Delete game account",
      description:
        "Delete a game account. Its roster, recruitment account, cafe account, PVP logs and gift inventory are kept, without a game account.",
      kind: "delete",
      input: {
        gameAccountId,
      },
    },
    ({ gameAccountId }, userId) => deleteGameAccount(userId, gameAccountId),
  );
}
