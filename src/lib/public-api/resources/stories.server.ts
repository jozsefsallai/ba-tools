import "server-only";

import { z } from "zod";
import { formatLoreSections, queryLore } from "@/lib/ai/lore.server";
import { ApiError } from "@/lib/public-api/response";

export const storySearchSchema = z.object({
  queries: z
    .array(z.string().trim().min(1).max(200))
    .min(1)
    .max(3)
    .describe(
      "1-3 short English searches using character, place and group names (e.g. `Hoshino Yume Abydos desert`). Phrase different angles of the same question as separate searches rather than one long one.",
    ),
});

export async function searchStory({
  queries,
}: z.output<typeof storySearchSchema>) {
  const context = await queryLore(queries);

  if (!context) {
    throw new ApiError(
      "INTERNAL_ERROR",
      "Story search is unavailable right now. Try again later.",
    );
  }

  return formatLoreSections(context) || "Nothing found.";
}
