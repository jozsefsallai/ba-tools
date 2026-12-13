import {
  metadataCorsOptionsRequestHandler,
  protectedResourceHandler,
} from "mcp-handler";
import { clerkIssuer } from "@/lib/mcp/auth.server";

export const OPTIONS = metadataCorsOptionsRequestHandler();

export function GET(req: Request) {
  return protectedResourceHandler({
    authServerUrls: [
      clerkIssuer(),
    ],
  })(req);
}
