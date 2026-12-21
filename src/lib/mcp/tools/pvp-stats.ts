import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  defineTool,
  paginationInput,
  paginationOpts,
} from "@/lib/mcp/define-tool";
import {
  getPvpStatsStatus,
  getPvpStatsSummary,
  listPvpTeams,
  pvpStatsSearchSchema,
  pvpStatsSummarySchema,
  pvpTeamsSchema,
  searchPvpStats,
} from "@/lib/public-api/resources/pvp-stats.server";

export function registerPvpStatsTools(server: McpServer) {
  defineTool(
    server,
    "get_pvp_stats_status",
    {
      title: "Get PVP stats status",
      description:
        "Whether the community PVP (Tactical Challenge) statistics are being rebuilt, and when they were last and will next be updated.",
      kind: "read",
    },
    () => getPvpStatsStatus(),
  );

  defineTool(
    server,
    "get_pvp_stats_summary",
    {
      title: "Get PVP stats summary",
      description:
        "How many matches of a PVP season are in the community statistics, and how many of them the attacker won (`clears`). For the best teams, use `list_pvp_teams`.",
      kind: "read",
      input: pvpStatsSummarySchema.shape,
    },
    (input) => getPvpStatsSummary(input),
  );

  defineTool(
    server,
    "list_pvp_teams",
    {
      title: "List PVP teams",
      description:
        "Ranked attack or defense teams for a PVP season, from community match records. Paginated.",
      kind: "read",
      input: {
        ...pvpTeamsSchema.shape,
        ...paginationInput,
      },
    },
    ({ limit, cursor, ...input }) =>
      listPvpTeams(
        input,
        paginationOpts({
          limit,
          cursor,
        }),
      ),
  );

  defineTool(
    server,
    "search_pvp_stats",
    {
      title: "Search PVP counters",
      description:
        "Find attack teams that beat a given defense team in a PVP season. Send all six `defenseTeam` slots in order (four strikers, then two specials); use `{}` for an empty slot, and `{ any: true }` for a special slot that can be anyone. Paginated.",
      kind: "read",
      rateLimit: "search",
      input: {
        ...pvpStatsSearchSchema.shape,
        ...paginationInput,
      },
    },
    ({ limit, cursor, ...input }) =>
      searchPvpStats(
        input,
        paginationOpts({
          limit,
          cursor,
        }),
      ),
  );
}
