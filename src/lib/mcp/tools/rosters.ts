import type { McpServer } from "@modelcontextprotocol/server";
import { convexToZodShape } from "@/lib/mcp/convex-to-zod";
import { defineTool, gameAccountInput, idInput } from "@/lib/mcp/define-tool";
import { rosterCreateDocs, rosterUpdateDocs } from "@/lib/mcp/field-docs";
import {
  createRoster,
  deleteRoster,
  getRoster,
  listRosters,
  updateRoster,
} from "@/lib/public-api/resources/rosters.server";
import { rosterCreateArgs, rosterUpdateArgs } from "~convex-lib/validators";

const rosterId = idInput("Roster id.");

export function registerRosterTools(server: McpServer) {
  defineTool(
    server,
    "list_rosters",
    {
      title: "List my rosters",
      description:
        "The user's game account rosters: the students they own and how far each is built.",
      kind: "read",
    },
    (_input, userId) => listRosters(userId),
  );

  defineTool(
    server,
    "get_roster",
    {
      title: "Get roster",
      description: "One of the user's rosters, with every student entry.",
      kind: "read",
      input: {
        rosterId,
      },
    },
    ({ rosterId }, userId) => getRoster(userId, rosterId),
  );

  defineTool(
    server,
    "create_roster",
    {
      title: "Create roster",
      description:
        "Create a roster for a game account. Send `gameAccountId`, which fills in the name, server, friend code and representative student. Without one, `gameServer` and `friendCode` are required. The friend code must be unique per game server. Add students with `update_roster`.",
      kind: "create",
      input: convexToZodShape(rosterCreateArgs, rosterCreateDocs),
    },
    (input, userId) => createRoster(userId, input),
  );

  defineTool(
    server,
    "update_roster",
    {
      title: "Update roster",
      description:
        "Change a roster. Only the fields sent change; `students` replaces the whole student list, so send every entry.",
      kind: "update",
      input: {
        rosterId,
        ...convexToZodShape(rosterUpdateArgs, rosterUpdateDocs),
        ...gameAccountInput,
      },
    },
    ({ rosterId, ...patch }, userId) => updateRoster(userId, rosterId, patch),
  );

  defineTool(
    server,
    "delete_roster",
    {
      title: "Delete roster",
      description: "Permanently delete a roster.",
      kind: "delete",
      input: {
        rosterId,
      },
    },
    ({ rosterId }, userId) => deleteRoster(userId, rosterId),
  );
}
