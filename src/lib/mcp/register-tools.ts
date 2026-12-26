import type { McpServer } from "@modelcontextprotocol/server";
import { registerAccountTools } from "@/lib/mcp/tools/account";
import { registerCafeVisitTools } from "@/lib/mcp/tools/cafe-visits";
import { registerCalculatorTools } from "@/lib/mcp/tools/calculators";
import { registerFormationTools } from "@/lib/mcp/tools/formations";
import { registerGameAccountTools } from "@/lib/mcp/tools/game-accounts";
import { registerGameDataTools } from "@/lib/mcp/tools/game-data";
import { registerGiftInventoryTools } from "@/lib/mcp/tools/gift-inventories";
import { registerPvpTools } from "@/lib/mcp/tools/pvp";
import { registerPvpStatsTools } from "@/lib/mcp/tools/pvp-stats";
import { registerRecruitmentTools } from "@/lib/mcp/tools/recruitment";
import { registerRosterTools } from "@/lib/mcp/tools/rosters";
import { registerSharedContentTools } from "@/lib/mcp/tools/shared-content";
import { registerStoryTools } from "@/lib/mcp/tools/stories";
import { registerTimelineGroupTools } from "@/lib/mcp/tools/timeline-groups";
import { registerTimelineTools } from "@/lib/mcp/tools/timelines";

export function registerMcpTools(server: McpServer) {
  registerGameDataTools(server);
  registerStoryTools(server);
  registerCalculatorTools(server);
  registerSharedContentTools(server);
  registerPvpStatsTools(server);
  registerAccountTools(server);
  registerGameAccountTools(server);
  registerFormationTools(server);
  registerTimelineTools(server);
  registerTimelineGroupTools(server);
  registerRosterTools(server);
  registerGiftInventoryTools(server);
  registerPvpTools(server);
  registerRecruitmentTools(server);
  registerCafeVisitTools(server);
}
