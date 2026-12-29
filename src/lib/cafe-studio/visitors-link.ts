import { toLayoutStudentIds } from "@/lib/cafe-studio/layout";

export const VISITORS_PARAM = "visitors";

export function visitorsHref(characterIds: number[]) {
  return `/cafe-studio?${VISITORS_PARAM}=${characterIds.join(",")}`;
}

export function parseVisitors(value: string | null) {
  return toLayoutStudentIds((value ?? "").split(",").map(Number));
}
