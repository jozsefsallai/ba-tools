import "server-only";

import { type LoreContext, searchStories } from "./story-search.server";

export async function queryLore(
  queries: string[],
): Promise<LoreContext | null> {
  try {
    return await searchStories(queries);
  } catch (err) {
    console.error("Story lookup failed", err);
    return null;
  }
}

export function formatLoreSections(context: LoreContext) {
  const sections: string[] = [];

  if (context.summaries.length > 0) {
    sections.push(`[SUMMARIES]\n${context.summaries.join("\n\n")}`);
  }

  if (context.passages.length > 0) {
    sections.push(`[STORY PASSAGES]\n${context.passages.join("\n\n")}`);
  }

  return sections.join("\n\n");
}
