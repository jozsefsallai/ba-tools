// Both the studio and the service worker (`src/sw.ts`) fill these
export const CAFE_ASSET_CACHE = "cafe-planner-assets";
export const CAFE_PAGE_CACHE = "cafe-planner-page";

export const CAFE_ASSET_DIR = "v2/models/cafe";

const STUDIO_PATH = /^(?:\/ja)?\/cafe-studio\/?$/;

export function isStudioPage(pathname: string) {
  return STUDIO_PATH.test(pathname);
}
