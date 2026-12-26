import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { convexToZodShape } from "@/lib/mcp/convex-to-zod";
import {
  defineTool,
  gameAccountInput,
  idInput,
  paginationInput,
  paginationOpts,
} from "@/lib/mcp/define-tool";
import {
  pvpEnemyPresetCreateDocs,
  pvpEnemyPresetUpdateDocs,
  pvpEnemyTeamCreateDocs,
  pvpEnemyTeamUpdateDocs,
  pvpFormationPresetCreateDocs,
  pvpFormationPresetUpdateDocs,
  pvpMatchCreateDocs,
  pvpMatchUpdateDocs,
  pvpSeasonDocs,
} from "@/lib/mcp/field-docs";
import {
  createPvpEnemyPreset,
  createPvpEnemyTeam,
  createPvpFormationPreset,
  createPvpMatch,
  createPvpSeason,
  deletePvpEnemyPreset,
  deletePvpEnemyTeam,
  deletePvpFormationPreset,
  deletePvpMatch,
  deletePvpSeason,
  getPvpEnemyPreset,
  getPvpEnemyTeam,
  getPvpFormationPreset,
  getPvpMatch,
  getPvpSeason,
  listPvpEnemyPresets,
  listPvpEnemyPresetTeams,
  listPvpFormationPresets,
  listPvpMatches,
  listPvpSeasons,
  updatePvpEnemyPreset,
  updatePvpEnemyTeam,
  updatePvpFormationPreset,
  updatePvpMatch,
  updatePvpSeason,
} from "@/lib/public-api/resources/pvp.server";
import {
  pvpEnemyPresetCreateArgs,
  pvpEnemyPresetUpdateArgs,
  pvpEnemyTeamCreateArgs,
  pvpEnemyTeamUpdateArgs,
  pvpFormationPresetCreateArgs,
  pvpFormationPresetUpdateArgs,
  pvpMatchCreateArgs,
  pvpMatchUpdateArgs,
  pvpSeasonArgs,
} from "~convex-lib/validators";

const seasonFields = convexToZodShape(pvpSeasonArgs, pvpSeasonDocs);
const seasonId = idInput("PVP log id from `list_pvp_seasons`.");
const matchId = idInput("Match id.");
const presetId = idInput("Preset id.");
const teamId = idInput("Enemy team id.");
const search = z.string().optional().describe("Filter by name.");

function registerSeasonTools(server: McpServer) {
  defineTool(
    server,
    "list_pvp_seasons",
    {
      title: "List my PVP logs",
      description:
        "The user's PVP (Tactical Challenge) logs, each holding the matches of one game account on one game server in one game season (`seasonNumber`). A user can have several logs in the same game season. Matches, presets, and enemy teams all belong to a log. The `season` in tool names and `seasonId` refer to these logs.",
      kind: "read",
    },
    (_input, userId) => listPvpSeasons(userId),
  );

  defineTool(
    server,
    "get_pvp_season",
    {
      title: "Get PVP log",
      description: "One PVP log.",
      kind: "read",
      input: {
        seasonId,
      },
    },
    ({ seasonId }, userId) => getPvpSeason(userId, seasonId),
  );

  defineTool(
    server,
    "create_pvp_season",
    {
      title: "Create PVP log",
      description:
        "Start a PVP log for a game account's matches in one game season. Send `gameAccountId`, or `gameServer` without one.",
      kind: "create",
      input: seasonFields,
    },
    (input, userId) => createPvpSeason(userId, input),
  );

  defineTool(
    server,
    "update_pvp_season",
    {
      title: "Update PVP log",
      description:
        "Change a PVP log, or archive it with `archived`. Only the fields sent change.",
      kind: "update",
      input: {
        seasonId,
        ...z.object(seasonFields).partial().shape,
        ...gameAccountInput,
        archived: z
          .boolean()
          .optional()
          .describe("Archives the log, or restores it with `false`."),
      },
    },
    ({ seasonId, ...patch }, userId) =>
      updatePvpSeason(userId, seasonId, patch),
  );

  defineTool(
    server,
    "delete_pvp_season",
    {
      title: "Delete PVP log",
      description:
        "Permanently delete a PVP log with all of its matches, presets, and enemy teams.",
      kind: "delete",
      input: {
        seasonId,
      },
    },
    ({ seasonId }, userId) => deletePvpSeason(userId, seasonId),
  );
}

function registerMatchTools(server: McpServer) {
  defineTool(
    server,
    "list_pvp_matches",
    {
      title: "List PVP matches",
      description:
        "The matches recorded in a PVP log. `from` and `to` (Unix ms) narrow it to a date range.",
      kind: "read",
      input: {
        seasonId,
        from: z
          .number()
          .int()
          .optional()
          .describe("Earliest match date, as Unix ms."),
        to: z
          .number()
          .int()
          .optional()
          .describe("Latest match date, as Unix ms."),
      },
    },
    ({ seasonId, ...range }, userId) => listPvpMatches(userId, seasonId, range),
  );

  defineTool(
    server,
    "get_pvp_match",
    {
      title: "Get PVP match",
      description: "One recorded match.",
      kind: "read",
      input: {
        seasonId,
        matchId,
      },
    },
    ({ seasonId, matchId }, userId) => getPvpMatch(userId, seasonId, matchId),
  );

  defineTool(
    server,
    "create_pvp_match",
    {
      title: "Record PVP match",
      description:
        "Record a match. `date` is Unix ms. `ownTeam` and `opponentTeam` hold exactly six slots in order (four strikers, then two specials), and each slot can also record `level`, `starLevel`, `ueLevel` and `damage`; student ids come from `search_students`. `autoCreateEnemyPreset` files the opponent under an enemy preset named `opponentName`, creating it if needed.",
      kind: "create",
      input: {
        seasonId,
        ...convexToZodShape(pvpMatchCreateArgs, pvpMatchCreateDocs),
      },
    },
    ({ seasonId, ...input }, userId) => createPvpMatch(userId, seasonId, input),
  );

  defineTool(
    server,
    "update_pvp_match",
    {
      title: "Update PVP match",
      description:
        "Change a recorded match. Only the fields sent change; teams sent replace the whole team.",
      kind: "update",
      input: {
        seasonId,
        matchId,
        ...convexToZodShape(pvpMatchUpdateArgs, pvpMatchUpdateDocs),
      },
    },
    ({ seasonId, matchId, ...patch }, userId) =>
      updatePvpMatch(userId, seasonId, matchId, patch),
  );

  defineTool(
    server,
    "delete_pvp_match",
    {
      title: "Delete PVP match",
      description: "Permanently delete a recorded match.",
      kind: "delete",
      input: {
        seasonId,
        matchId,
      },
    },
    ({ seasonId, matchId }, userId) =>
      deletePvpMatch(userId, seasonId, matchId),
  );
}

function registerFormationPresetTools(server: McpServer) {
  defineTool(
    server,
    "list_pvp_formation_presets",
    {
      title: "List PVP formation presets",
      description: "The user's saved teams in a PVP log.",
      kind: "read",
      input: {
        seasonId,
        search,
      },
    },
    ({ seasonId, search }, userId) =>
      listPvpFormationPresets(userId, seasonId, {
        search,
      }),
  );

  defineTool(
    server,
    "get_pvp_formation_preset",
    {
      title: "Get PVP formation preset",
      description: "One saved team.",
      kind: "read",
      input: {
        seasonId,
        presetId,
      },
    },
    ({ seasonId, presetId }, userId) =>
      getPvpFormationPreset(userId, seasonId, presetId),
  );

  defineTool(
    server,
    "create_pvp_formation_preset",
    {
      title: "Create PVP formation preset",
      description:
        "Save one of the user's teams for attack, defense, or both. `team` holds six slots in order (four strikers, then two specials).",
      kind: "create",
      input: {
        seasonId,
        ...convexToZodShape(
          pvpFormationPresetCreateArgs,
          pvpFormationPresetCreateDocs,
        ),
      },
    },
    ({ seasonId, ...input }, userId) =>
      createPvpFormationPreset(userId, seasonId, input),
  );

  defineTool(
    server,
    "update_pvp_formation_preset",
    {
      title: "Update PVP formation preset",
      description: "Change a saved team. Only the fields sent change.",
      kind: "update",
      input: {
        seasonId,
        presetId,
        ...convexToZodShape(
          pvpFormationPresetUpdateArgs,
          pvpFormationPresetUpdateDocs,
        ),
      },
    },
    ({ seasonId, presetId, ...patch }, userId) =>
      updatePvpFormationPreset(userId, seasonId, presetId, patch),
  );

  defineTool(
    server,
    "delete_pvp_formation_preset",
    {
      title: "Delete PVP formation preset",
      description: "Permanently delete a saved team.",
      kind: "delete",
      input: {
        seasonId,
        presetId,
      },
    },
    ({ seasonId, presetId }, userId) =>
      deletePvpFormationPreset(userId, seasonId, presetId),
  );
}

function registerEnemyTools(server: McpServer) {
  defineTool(
    server,
    "list_pvp_enemy_presets",
    {
      title: "List PVP enemy presets",
      description:
        "Opponents the user tracks in a PVP log, each grouping that opponent's teams. Paginated.",
      kind: "read",
      input: {
        seasonId,
        search,
        ...paginationInput,
      },
    },
    ({ seasonId, search, ...page }, userId) =>
      listPvpEnemyPresets(
        userId,
        seasonId,
        {
          search,
        },
        paginationOpts(page),
      ),
  );

  defineTool(
    server,
    "get_pvp_enemy_preset",
    {
      title: "Get PVP enemy preset",
      description: "One tracked opponent.",
      kind: "read",
      input: {
        seasonId,
        presetId,
      },
    },
    ({ seasonId, presetId }, userId) =>
      getPvpEnemyPreset(userId, seasonId, presetId),
  );

  defineTool(
    server,
    "list_pvp_enemy_preset_teams",
    {
      title: "List PVP enemy preset teams",
      description: "The teams recorded for a tracked opponent.",
      kind: "read",
      input: {
        seasonId,
        presetId,
      },
    },
    ({ seasonId, presetId }, userId) =>
      listPvpEnemyPresetTeams(userId, seasonId, presetId),
  );

  defineTool(
    server,
    "create_pvp_enemy_preset",
    {
      title: "Create PVP enemy preset",
      description: "Start tracking an opponent in a PVP log.",
      kind: "create",
      input: {
        seasonId,
        ...convexToZodShape(pvpEnemyPresetCreateArgs, pvpEnemyPresetCreateDocs),
      },
    },
    ({ seasonId, ...input }, userId) =>
      createPvpEnemyPreset(userId, seasonId, input),
  );

  defineTool(
    server,
    "update_pvp_enemy_preset",
    {
      title: "Update PVP enemy preset",
      description: "Change a tracked opponent. Only the fields sent change.",
      kind: "update",
      input: {
        seasonId,
        presetId,
        ...convexToZodShape(pvpEnemyPresetUpdateArgs, pvpEnemyPresetUpdateDocs),
      },
    },
    ({ seasonId, presetId, ...patch }, userId) =>
      updatePvpEnemyPreset(userId, seasonId, presetId, patch),
  );

  defineTool(
    server,
    "delete_pvp_enemy_preset",
    {
      title: "Delete PVP enemy preset",
      description: "Permanently delete a tracked opponent.",
      kind: "delete",
      input: {
        seasonId,
        presetId,
      },
    },
    ({ seasonId, presetId }, userId) =>
      deletePvpEnemyPreset(userId, seasonId, presetId),
  );

  defineTool(
    server,
    "get_pvp_enemy_team",
    {
      title: "Get PVP enemy team",
      description: "One recorded enemy team.",
      kind: "read",
      input: {
        seasonId,
        teamId,
      },
    },
    ({ seasonId, teamId }, userId) => getPvpEnemyTeam(userId, seasonId, teamId),
  );

  defineTool(
    server,
    "create_pvp_enemy_team",
    {
      title: "Create PVP enemy team",
      description:
        "Record a team an opponent used, optionally under an enemy preset. `team` holds six slots in order (four strikers, then two specials).",
      kind: "create",
      input: {
        seasonId,
        ...convexToZodShape(pvpEnemyTeamCreateArgs, pvpEnemyTeamCreateDocs),
      },
    },
    ({ seasonId, ...input }, userId) =>
      createPvpEnemyTeam(userId, seasonId, input),
  );

  defineTool(
    server,
    "update_pvp_enemy_team",
    {
      title: "Update PVP enemy team",
      description:
        "Change a recorded enemy team. Only the fields sent change. The id can change if the team merges with an identical one.",
      kind: "update",
      input: {
        seasonId,
        teamId,
        ...convexToZodShape(pvpEnemyTeamUpdateArgs, pvpEnemyTeamUpdateDocs),
      },
    },
    ({ seasonId, teamId, ...patch }, userId) =>
      updatePvpEnemyTeam(userId, seasonId, teamId, patch),
  );

  defineTool(
    server,
    "delete_pvp_enemy_team",
    {
      title: "Delete PVP enemy team",
      description: "Permanently delete a recorded enemy team.",
      kind: "delete",
      input: {
        seasonId,
        teamId,
      },
    },
    ({ seasonId, teamId }, userId) =>
      deletePvpEnemyTeam(userId, seasonId, teamId),
  );
}

export function registerPvpTools(server: McpServer) {
  registerSeasonTools(server);
  registerMatchTools(server);
  registerFormationPresetTools(server);
  registerEnemyTools(server);
}
