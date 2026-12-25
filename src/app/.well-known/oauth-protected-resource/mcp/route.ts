import {
  metadataCorsHandler,
  protectedResourceMetadataHandler,
} from "@clerk/mcp-tools/next";
import { MCP_AUTH_OPTIONS } from "@/lib/mcp/auth.server";

export const GET = protectedResourceMetadataHandler(MCP_AUTH_OPTIONS);
export const OPTIONS = metadataCorsHandler();
