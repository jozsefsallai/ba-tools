export const JUSTIN_PLANNER = {
  name: "Justin's Planner",
  url: "https://justin163.com/planner/",
};

export type JustinPlannerFile = Record<string, unknown> & {
  characters: unknown[];
  owned_materials?: Record<string, unknown>;
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isJustinPlannerFile(data: unknown): data is JustinPlannerFile {
  return (
    isRecord(data) &&
    Array.isArray(data.characters) &&
    (data.owned_materials === undefined || isRecord(data.owned_materials))
  );
}

export function parseJustinPlannerFile(content: string) {
  const data: unknown = JSON.parse(content);

  if (!isJustinPlannerFile(data)) {
    throw new Error("Not a Justin's Planner export");
  }

  return data;
}
