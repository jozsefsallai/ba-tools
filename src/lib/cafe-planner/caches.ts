// Both the planner and the service worker (`src/sw.ts`) fill these
export const CAFE_ASSET_CACHE = "cafe-planner-assets";
export const CAFE_PAGE_CACHE = "cafe-planner-page";

export const CAFE_ASSET_DIR = "v2/models/cafe";

const PLANNER_PATH = /^(?:\/ja)?\/cafe-planner\/?$/;

export function isPlannerPage(pathname: string) {
  return PLANNER_PATH.test(pathname);
}
