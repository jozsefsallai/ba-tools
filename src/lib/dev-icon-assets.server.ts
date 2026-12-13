import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ItemIconCatalog } from "@/lib/inventory-scan/catalog-format";
import type { PvpIconCatalog } from "@/lib/pvp/icon-match";

const ASSET_FILENAME = /^[a-f0-9]{16}\.(json|bin)$/;

export type IconAssetRouteContext = {
  params: Promise<{
    filename: string;
  }>;
};

function notFound() {
  return new Response(null, {
    status: 404,
  });
}

// Serves the icon catalogs built into .cache/pvp-ocr/v2/ocr/<folder> by the
// prepare scripts, so development doesn't need them uploaded.
export async function serveDevIconAsset(
  { params }: IconAssetRouteContext,
  folder: "item-icons" | "pvp-icons",
) {
  if (process.env.NODE_ENV !== "development") {
    return notFound();
  }

  const { filename } = await params;

  if (!ASSET_FILENAME.test(filename)) {
    return notFound();
  }

  const directory = join(process.cwd(), ".cache/pvp-ocr/v2/ocr", folder);
  const manifest = filename.endsWith(".json");

  try {
    const body = await readFile(
      join(directory, manifest ? "manifest.json" : filename),
    );

    if (manifest) {
      const catalog: Pick<ItemIconCatalog | PvpIconCatalog, "asset"> =
        JSON.parse(body.toString());

      if (catalog.asset !== filename.replace(/\.json$/, ".bin")) {
        return notFound();
      }
    }

    return new Response(new Uint8Array(body), {
      headers: {
        "Content-Type": manifest
          ? "application/json"
          : "application/octet-stream",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return notFound();
    }

    throw error;
  }
}
