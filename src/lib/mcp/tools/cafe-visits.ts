import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
  CAFES,
  MAX_PINNED_STUDENTS,
  MAX_VISITS_PER_SAVE,
} from "@/lib/cafe-visits/cafes";
import { convexToZodShape } from "@/lib/mcp/convex-to-zod";
import {
  defineTool,
  gameAccountInput,
  idInput,
  paginationInput,
  paginationOpts,
} from "@/lib/mcp/define-tool";
import {
  cafeAccountDocs,
  cafeFurnitureDocs,
  cafeInviteDocs,
  cafeVisitDocs,
} from "@/lib/mcp/field-docs";
import {
  createCafeAccount,
  createCafeFurniture,
  deleteCafeAccount,
  deleteCafeFurniture,
  deleteCafeInvite,
  deleteCafeVisit,
  getCafeAccount,
  getCafeStatistics,
  listCafeAccounts,
  listCafeFurniture,
  listCafeInvites,
  listCafeVisits,
  listInteractiveFurniture,
  MAX_CAFE_QUERY_TIME,
  saveCafeInvite,
  saveCafeVisits,
  updateCafeAccount,
  updateCafeFurniture,
} from "@/lib/public-api/resources/cafe-visits.server";
import {
  cafeAccountArgs,
  cafeFurnitureArgs,
  cafeInviteArgs,
  cafeVisitArgs,
} from "~convex-lib/validators";

const accountFields = convexToZodShape(cafeAccountArgs, cafeAccountDocs);
const visitFields = convexToZodShape(cafeVisitArgs, cafeVisitDocs);
const inviteFields = convexToZodShape(cafeInviteArgs, cafeInviteDocs);
const furnitureFields = convexToZodShape(cafeFurnitureArgs, cafeFurnitureDocs);

const accountId = idInput("Cafe account id.");

const cafeFilter = z
  .literal(CAFES)
  .optional()
  .describe("Only the cafe with this number. Every cafe when left out.");

const rangeFilter = {
  cafe: cafeFilter,
  from: z
    .number()
    .int()
    .min(0)
    .max(MAX_CAFE_QUERY_TIME)
    .optional()
    .describe("Only from this Unix timestamp in milliseconds on."),
  to: z
    .number()
    .int()
    .min(0)
    .max(MAX_CAFE_QUERY_TIME)
    .optional()
    .describe("Only before this Unix timestamp in milliseconds."),
};

export function registerCafeVisitTools(server: McpServer) {
  defineTool(
    server,
    "list_interactive_furniture",
    {
      title: "List interactive furniture",
      description:
        "Cafe furniture that some students interact with, which raises their chance of visiting the cafe it's placed in. Each piece has its `id`, names, `iconName` and the `studentIds` it attracts.",
      kind: "read",
    },
    () => listInteractiveFurniture(),
  );

  defineTool(
    server,
    "list_cafe_accounts",
    {
      title: "List my cafe accounts",
      description:
        "The game accounts the user tracks cafe visitors for, with how many cycles and visits are recorded. Active accounts come first in the user's display order, then archived ones (`archived: true`).",
      kind: "read",
    },
    (_input, userId) => listCafeAccounts(userId),
  );

  defineTool(
    server,
    "get_cafe_account",
    {
      title: "Get cafe account",
      description:
        "One cafe account with a summary of what's recorded, and `currentCycleStart`, the start of the visit cycle running now.",
      kind: "read",
      input: {
        accountId,
      },
    },
    ({ accountId }, userId) => getCafeAccount(userId, accountId),
  );

  defineTool(
    server,
    "create_cafe_account",
    {
      title: "Create cafe account",
      description:
        "Start tracking cafe visitors for a game account. Send `gameAccountId`, or `name` and `gameServer` without one. Every account has two cafes.",
      kind: "create",
      input: accountFields,
    },
    (input, userId) => createCafeAccount(userId, input),
  );

  defineTool(
    server,
    "update_cafe_account",
    {
      title: "Update cafe account",
      description:
        "Rename a cafe account or change its server, pin students with `pinnedStudentIds`, or archive it with `archived`. Only the fields sent change.",
      kind: "update",
      input: {
        accountId,
        ...z.object(accountFields).partial().shape,
        ...gameAccountInput,
        pinnedStudentIds: z
          .array(z.string())
          .max(MAX_PINNED_STUDENTS)
          .optional()
          .describe(
            "The students the user keeps an eye on, highlighted in their history and compared in the statistics. Replaces the whole list; `[]` unpins everyone.",
          ),
        archived: z
          .boolean()
          .optional()
          .describe(
            "Archives the account, hiding it from the active list while keeping its records, or restores it with `false`.",
          ),
      },
    },
    ({ accountId, ...patch }, userId) =>
      updateCafeAccount(userId, accountId, patch),
  );

  defineTool(
    server,
    "delete_cafe_account",
    {
      title: "Delete cafe account",
      description:
        "Permanently delete a cafe account with all of its visits, invites and furniture.",
      kind: "delete",
      input: {
        accountId,
      },
    },
    ({ accountId }, userId) => deleteCafeAccount(userId, accountId),
  );

  defineTool(
    server,
    "list_cafe_visits",
    {
      title: "List cafe visits",
      description:
        "The recorded visitors of a cafe account, newest cycle first, a page at a time: one entry per cafe and cycle, with `cycleStart` and the `studentIds` that visited. For who visits most, use `get_cafe_statistics` instead of paging through every visit.",
      kind: "read",
      input: {
        accountId,
        ...rangeFilter,
        ...paginationInput,
      },
    },
    ({ accountId, limit, cursor, ...query }, userId) =>
      listCafeVisits(
        userId,
        accountId,
        query,
        paginationOpts({
          limit,
          cursor,
        }),
      ),
  );

  defineTool(
    server,
    "save_cafe_visits",
    {
      title: "Record cafe visits",
      description: `Record the visitors of one or more cafe cycles (up to ${MAX_VISITS_PER_SAVE}), from the cafe's Visiting Student List. An entry replaces what was recorded for the same cafe and cycle.`,
      kind: "update",
      input: {
        accountId,
        visits: z
          .array(z.object(visitFields))
          .min(1)
          .max(MAX_VISITS_PER_SAVE)
          .describe("Each cafe and cycle to record, at most once each."),
      },
    },
    ({ accountId, visits }, userId) =>
      saveCafeVisits(userId, accountId, {
        visits,
      }),
  );

  defineTool(
    server,
    "delete_cafe_visit",
    {
      title: "Delete cafe visit",
      description: "Delete the recorded visitors of one cafe cycle.",
      kind: "delete",
      input: {
        accountId,
        visitId: idInput("Cafe visit id from `list_cafe_visits`."),
      },
    },
    ({ accountId, visitId }, userId) =>
      deleteCafeVisit(userId, accountId, visitId),
  );

  defineTool(
    server,
    "list_cafe_invites",
    {
      title: "List cafe invites",
      description:
        "The students the user invited with invitation tickets, newest cycle first, a page at a time.",
      kind: "read",
      input: {
        accountId,
        ...rangeFilter,
        ...paginationInput,
      },
    },
    ({ accountId, limit, cursor, ...query }, userId) =>
      listCafeInvites(
        userId,
        accountId,
        query,
        paginationOpts({
          limit,
          cursor,
        }),
      ),
  );

  defineTool(
    server,
    "save_cafe_invite",
    {
      title: "Record cafe invite",
      description:
        "Record a student invited to a cafe. Each cafe takes one normal and one bonus invite per day, so this replaces an invite of the same kind on the same day and cafe.",
      kind: "update",
      input: {
        accountId,
        ...inviteFields,
      },
    },
    ({ accountId, ...input }, userId) =>
      saveCafeInvite(userId, accountId, input),
  );

  defineTool(
    server,
    "delete_cafe_invite",
    {
      title: "Delete cafe invite",
      description: "Delete a recorded invite.",
      kind: "delete",
      input: {
        accountId,
        inviteId: idInput("Cafe invite id from `list_cafe_invites`."),
      },
    },
    ({ accountId, inviteId }, userId) =>
      deleteCafeInvite(userId, accountId, inviteId),
  );

  defineTool(
    server,
    "list_cafe_furniture",
    {
      title: "List placed cafe furniture",
      description:
        "The interactive furniture the user placed in a cafe account's cafes, with copies and the cycles it was placed and removed in (no `removedOn` while it's still placed).",
      kind: "read",
      input: {
        accountId,
      },
    },
    ({ accountId }, userId) => listCafeFurniture(userId, accountId),
  );

  defineTool(
    server,
    "create_cafe_furniture",
    {
      title: "Record placed furniture",
      description:
        "Record interactive furniture placed in a cafe, so statistics can compare its students' visits with and without it.",
      kind: "create",
      input: {
        accountId,
        ...furnitureFields,
      },
    },
    ({ accountId, ...input }, userId) =>
      createCafeFurniture(userId, accountId, input),
  );

  defineTool(
    server,
    "update_cafe_furniture",
    {
      title: "Update placed furniture",
      description:
        "Change a furniture placement, e.g. set `removedOn` when it was taken out, or `null` to mark it placed again. Only the fields sent change.",
      kind: "update",
      input: {
        accountId,
        placementId: idInput("Placement id from `list_cafe_furniture`."),
        ...z.object(furnitureFields).partial().shape,
        removedOn: z
          .number()
          .nullable()
          .optional()
          .describe(
            `${cafeFurnitureDocs.removedOn} Send \`null\` to mark it placed again.`,
          ),
      },
    },
    ({ accountId, placementId, ...patch }, userId) =>
      updateCafeFurniture(userId, accountId, placementId, patch),
  );

  defineTool(
    server,
    "delete_cafe_furniture",
    {
      title: "Delete placed furniture",
      description: "Delete a furniture placement record.",
      kind: "delete",
      input: {
        accountId,
        placementId: idInput("Placement id from `list_cafe_furniture`."),
      },
    },
    ({ accountId, placementId }, userId) =>
      deleteCafeFurniture(userId, accountId, placementId),
  );

  defineTool(
    server,
    "get_cafe_statistics",
    {
      title: "Get cafe visit statistics",
      description:
        "Which students visit the user's cafes most, over every recorded month or the whole game months (04:00 JST on the 1st) from `from` to `to`; the months used come back as `from` and `to`. `trackedCycles` counts the cycles with visitors; each student has `visits`, `rate` (the share of tracked cycles they visited in), `visitsPerDay` (2 at most), visits per cafe, the last cycle they visited, and invites. Students who had interactive furniture placed in those months also get `furniture`: the cafe cycles, visits and rate at each number of copies placed in that cafe (0 = none), to compare. Statistics catch up with a change within moments.",
      kind: "read",
      input: {
        accountId,
        ...rangeFilter,
      },
    },
    ({ accountId, ...query }, userId) =>
      getCafeStatistics(userId, accountId, query),
  );
}
