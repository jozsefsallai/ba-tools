import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { defineTool } from "@/lib/mcp/define-tool";
import {
  searchStory,
  storySearchSchema,
} from "@/lib/public-api/resources/stories.server";

export function registerStoryTools(server: McpServer) {
  defineTool(
    server,
    "search_story",
    {
      title: "Search the story",
      description: [
        "Search Blue Archive's story scripts (Main Story, Special Operations, Event, Group, Mini and Bond stories released on JP) for what happened, who someone is, or what a character said. Returns chapter and episode summaries under [SUMMARIES] and matching dialogue under [STORY PASSAGES], each labelled with the story it comes from.",
        "Answer only from what the results say, and say so when they don't cover the question instead of guessing. The Main Story and Special Operations are the main plot; Event, Group, Mini and Bond stories are side stories and can be lighthearted, so don't present them as main plot events. `Sensei (choice N)` lines are dialogue options the player picks, so don't state that Sensei said any particular one.",
        "If the first results miss, search again with other names or wording.",
      ].join("\n\n"),
      kind: "read",
      input: storySearchSchema.shape,
      rateLimit: "search",
    },
    (input) => searchStory(input),
  );
}
