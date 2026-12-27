import { CAFE_PAGE_CACHE, isPlannerPage } from "@/lib/cafe-planner/caches";

const STATIC_PATH = "/_next/static/";
const STATIC_FILE =
  /\/_next\/static\/[^"'\\\s<>]+?\.(?:js|css|woff2)(?:\?[\w=&-]+)?/g;

/** The files the page's HTML names, and those it loaded later. */
function filesOf(html: string) {
  const named = [
    ...html.matchAll(STATIC_FILE),
  ].map(([path]) => new URL(path, window.location.origin).href);

  const loaded = performance
    .getEntriesByType("resource")
    .map(({ name }) => new URL(name))
    .filter(
      ({ origin, pathname }) =>
        origin === window.location.origin && pathname.startsWith(STATIC_PATH),
    )
    .map(({ href }) => href);

  return [
    ...new Set([
      ...named,
      ...loaded,
    ]),
  ];
}

/** Keeps the open planner page and its files. Every deployment has new ones. */
export async function storeOfflinePage() {
  const { pathname } = window.location;

  if (!isPlannerPage(pathname)) {
    return;
  }

  // Its script has to be among the loaded files
  await import("@/lib/cafe-planner/scene");

  const page = await fetch(pathname);

  if (!page.ok || page.redirected) {
    return;
  }

  const cache = await caches.open(CAFE_PAGE_CACHE);
  const files = filesOf(await page.clone().text());
  const cached = new Set((await cache.keys()).map(({ url }) => url));

  await cache.addAll(files.filter((url) => !cached.has(url)));
  await cache.put(pathname, page);

  const current = new Set(files);

  // The page in the other language has the same files, unless it's from an earlier deployment
  for (const url of cached) {
    if (!current.has(url) && !isPlannerPage(new URL(url).pathname)) {
      await cache.delete(url);
    }
  }
}
