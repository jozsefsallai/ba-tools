import type { UIMessage } from "ai";
import type { Doc } from "~convex/dataModel";

export const PLANA_ERROR_CODES = [
  "not_configured",
  "invalid_key",
  "no_credits",
  "rate_limited",
  "model_not_found",
  "model_no_tools",
  "filtered",
  "generic",
] as const;

export type PlanaStatusKey = "recalling";

type StoredToolPart = Extract<
  Doc<"planaTurn">["assistantVariants"][number]["parts"][number],
  {
    type: "tool";
  }
>;

export type PlanaToolStatus = StoredToolPart["status"];

export type PlanaSavedTool = Omit<StoredToolPart, "type">;

export type PlanaDataTypes = {
  status: {
    key: PlanaStatusKey;
  };
  savedTool: PlanaSavedTool;
};

export type PlanaChatMessage = UIMessage<unknown, PlanaDataTypes>;

export type PlanaErrorCode = (typeof PLANA_ERROR_CODES)[number];

export function toPlanaErrorCode(message: string | undefined): PlanaErrorCode {
  return PLANA_ERROR_CODES.find((code) => code === message) ?? "generic";
}
