import {
  type IconAssetRouteContext,
  serveDevIconAsset,
} from "@/lib/dev-icon-assets.server";

export const runtime = "nodejs";

export function GET(_request: Request, context: IconAssetRouteContext) {
  return serveDevIconAsset(context, "item-icons");
}
