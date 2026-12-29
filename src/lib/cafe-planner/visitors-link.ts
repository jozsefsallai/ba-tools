import { toLayoutStudentIds } from "@/lib/cafe-planner/layout";

export const VISITORS_PARAM = "visitors";

export function visitorsHref(characterIds: number[]) {
  return `/cafe-planner?${VISITORS_PARAM}=${characterIds.join(",")}`;
}

export function parseVisitors(value: string | null) {
  return toLayoutStudentIds((value ?? "").split(",").map(Number));
}
