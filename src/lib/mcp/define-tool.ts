import "server-only";

import type {
  CallToolResult,
  McpServer,
  ServerContext,
  ToolAnnotations,
} from "@modelcontextprotocol/server";
import type { PaginationOptions } from "convex/server";
import { z } from "zod";
import { mcpUserId } from "@/lib/mcp/auth.server";
import { withEnumLabels, withGiftNames } from "@/lib/mcp/enrich.server";
import { toApiError } from "@/lib/public-api/convex.server";
import {
  type RateLimitTier,
  rateLimit,
  rateLimitedError,
  retryAfterSeconds,
} from "@/lib/public-api/rate-limit.server";
import { ApiError } from "@/lib/public-api/response";

const ANNOTATIONS: Record<ToolKind, ToolAnnotations> = {
  read: {
    readOnlyHint: true,
    openWorldHint: false,
  },
  create: {
    readOnlyHint: false,
    destructiveHint: false,
    openWorldHint: false,
  },
  update: {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: true,
    openWorldHint: false,
  },
  delete: {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: true,
    openWorldHint: false,
  },
};

type ToolKind = "read" | "create" | "update" | "delete";

type ToolConfig<S extends z.ZodRawShape> = {
  title: string;
  description: string;
  kind: ToolKind;
  input?: S;
  /** Overrides the per-user bucket picked from `kind`. */
  rateLimit?: RateLimitTier;
  /** Overrides the annotation picked from `kind`. */
  idempotent?: boolean;
};

function textResult(text: string, isError = false): CallToolResult {
  return {
    content: [
      {
        type: "text",
        text,
      },
    ],
    ...(isError && {
      isError,
    }),
  };
}

function errorResult(error: ApiError) {
  const details =
    error.details !== undefined
      ? `\n${JSON.stringify(error.details, null, 2)}`
      : "";

  return textResult(`${error.code}: ${error.message}${details}`, true);
}

export function defineTool<S extends z.ZodRawShape = z.ZodRawShape>(
  server: McpServer,
  name: string,
  {
    title,
    description,
    kind,
    input,
    rateLimit: tier,
    idempotent,
  }: ToolConfig<S>,
  run: (
    args: z.output<z.ZodObject<S>>,
    userId: string,
  ) => Promise<unknown> | unknown,
) {
  async function callback(
    args: z.output<z.ZodObject<S>>,
    ctx: ServerContext,
  ): Promise<CallToolResult> {
    const userId = mcpUserId(ctx.http?.authInfo);

    if (!userId) {
      return errorResult(new ApiError("UNAUTHORIZED", "Sign-in required."));
    }

    try {
      const state = await rateLimit(
        tier ?? (kind === "read" ? "userRead" : "userWrite"),
        `user:${userId}`,
      );

      if (state && !state.success) {
        return errorResult(rateLimitedError(retryAfterSeconds(state)));
      }

      const result = await run(args, userId);

      if (result === undefined) {
        return textResult("Done.");
      }

      // Prose (like story passages) reads better unescaped.
      if (typeof result === "string") {
        return textResult(result);
      }

      const enriched = withEnumLabels(await withGiftNames(result));

      return textResult(JSON.stringify(enriched, null, 2));
    } catch (error) {
      const apiError = toApiError(error);

      if (
        apiError.fromArgumentValidation &&
        (kind === "read" || kind === "delete")
      ) {
        return errorResult(new ApiError("NOT_FOUND", "Not found."));
      }

      return errorResult(apiError);
    }
  }

  server.registerTool(
    name,
    {
      title,
      description,
      inputSchema: z.object(input ?? ({} as S)),
      annotations: {
        title,
        ...ANNOTATIONS[kind],
        ...(idempotent !== undefined && {
          idempotentHint: idempotent,
        }),
      },
    },
    callback,
  );
}

export const paginationInput = {
  limit: z
    .number()
    .int()
    .min(1)
    .max(100)
    .default(50)
    .describe("Page size (1-100)."),
  cursor: z
    .string()
    .optional()
    .describe("`pagination.nextCursor` from the previous page."),
};

export function paginationOpts({
  limit,
  cursor,
}: {
  limit: number;
  cursor?: string;
}): PaginationOptions {
  return {
    numItems: limit,
    cursor: cursor ?? null,
  };
}

export function idInput(description: string) {
  return z.string().min(1).describe(description);
}

export const gameAccountInput = {
  gameAccountId: z
    .string()
    .min(1)
    .nullable()
    .optional()
    .describe(
      "Moves it to this game account from `list_game_accounts`, and gives it the account's name and server. `null` takes it out of its game account. While it's in one, the name, server and friend code can only be changed with `update_game_account` (a PVP log keeps its own name).",
    ),
};
