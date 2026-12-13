import "server-only";

import { buildCDNAbsoluteUrl } from "@/lib/url";

// Remote artwork is fetched before rendering, so a missing asset can't break
// the card.
export async function fetchOgArtwork(url: string): Promise<string | undefined> {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(5000),
    });

    const contentType = response.headers.get("content-type");

    if (!response.ok || !contentType?.startsWith("image/")) {
      return undefined;
    }

    const base64 = Buffer.from(await response.arrayBuffer()).toString("base64");

    return `data:${contentType};base64,${base64}`;
  } catch {
    return undefined;
  }
}

export function studentIcon(id: string) {
  return buildCDNAbsoluteUrl(
    `v2/images/students/icons/${encodeURIComponent(id)}.png`,
  );
}
