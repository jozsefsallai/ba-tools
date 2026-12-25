import "server-only";

import type { McpAuthOptions } from "@clerk/mcp-tools/next";
import type { AuthInfo } from "@modelcontextprotocol/server";
import { SITE_ORIGIN } from "@/lib/og-metadata.server";

const DEFAULT_ORIGIN =
  process.env.NODE_ENV === "development"
    ? "http://localhost:3000"
    : SITE_ORIGIN;

export const MCP_AUTH_OPTIONS = {
  resourceUrl: process.env.MCP_RESOURCE_URL || `${DEFAULT_ORIGIN}/mcp`,
  requiredScopes: [
    "profile",
  ],
  discoverable: false,
} satisfies McpAuthOptions;

// Clerk's `isClerkAuthInfo` would reject the auth info Plana passes.
export function mcpUserId(authInfo: Pick<AuthInfo, "extra"> | undefined) {
  const userId = authInfo?.extra?.userId;

  return typeof userId === "string" ? userId : undefined;
}
