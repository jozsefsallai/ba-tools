/// <reference lib="webworker" />

import { defaultCache } from "@serwist/next/worker";
import type {
  PrecacheEntry,
  RouteMatchCallbackOptions,
  RuntimeCaching,
  SerwistGlobalConfig,
} from "serwist";
import {
  CacheableResponsePlugin,
  CacheFirst,
  ExpirationPlugin,
  Serwist,
} from "serwist";
import {
  CAFE_ASSET_CACHE,
  CAFE_ASSET_DIR,
  CAFE_PAGE_CACHE,
  isPlannerPage,
} from "@/lib/cafe-planner/caches";
import {
  getPvpIconAssetBaseUrl,
  getPvpIconCatalogUrl,
  getPvpOcrAssetBaseUrl,
} from "@/lib/pvp/ocr-asset-url";
import { buildCDNUrl } from "@/lib/url";

const ICON_TEMPLATE_FILE = /^[a-f0-9]{16}\.bin$/;

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const ocrAssetUrl = getPvpOcrAssetBaseUrl();
const iconAssetUrl = getPvpIconAssetBaseUrl();
const iconCatalogUrl = getPvpIconCatalogUrl();

const cafeAssetUrl = buildCDNUrl(`${CAFE_ASSET_DIR}/`);

const workerOrigins = new Set([
  self.location.origin,
  ocrAssetUrl.origin,
  iconAssetUrl.origin,
]);

function matchesEntry(
  matcher: RuntimeCaching["matcher"],
  options: RouteMatchCallbackOptions,
) {
  if (typeof matcher === "function") {
    return Boolean(matcher(options));
  }

  if (matcher instanceof RegExp) {
    const match = matcher.exec(options.url.href);

    return Boolean(match) && (options.sameOrigin || match?.index === 0);
  }

  return options.url.href === new URL(matcher, self.location.href).href;
}

const ownOriginCache: RuntimeCaching[] = defaultCache.map((entry) => ({
  ...entry,
  matcher: (options) =>
    workerOrigins.has(options.url.origin) &&
    matchesEntry(entry.matcher, options),
}));

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      matcher: ({ request, url }) =>
        request.destination === "image" && url.href.startsWith(cafeAssetUrl),
      handler: new CacheFirst({
        cacheName: CAFE_ASSET_CACHE,
      }),
    },
    {
      // Without a connection, the page the planner stored itself: its files are kept
      // with it, unlike those of pages in the shared caches
      matcher: ({ request, sameOrigin, url }) =>
        sameOrigin &&
        request.mode === "navigate" &&
        isPlannerPage(url.pathname),
      handler: async ({ event, request, url }) => {
        try {
          const preloaded = await (event as FetchEvent).preloadResponse;

          return preloaded ?? (await fetch(request));
        } catch (error) {
          const cached = await caches.match(url.pathname, {
            cacheName: CAFE_PAGE_CACHE,
          });

          if (cached) {
            return cached;
          }

          throw error;
        }
      },
    },
    {
      matcher: ({ url }) =>
        url.origin === ocrAssetUrl.origin &&
        url.pathname.startsWith(ocrAssetUrl.pathname),
      handler: new CacheFirst({
        cacheName: "pvp-ocr-assets",
        plugins: [
          new CacheableResponsePlugin({
            statuses: [
              0,
              200,
            ],
          }),
        ],
      }),
    },
    {
      matcher: ({ url }) => url.href === iconCatalogUrl.href,
      handler: new CacheFirst({
        cacheName: "pvp-icon-manifest",
        plugins: [
          new ExpirationPlugin({
            maxEntries: 4,
          }),
        ],
      }),
    },
    {
      matcher: ({ url }) =>
        url.origin === iconAssetUrl.origin &&
        url.pathname.startsWith(iconAssetUrl.pathname) &&
        ICON_TEMPLATE_FILE.test(
          url.pathname.slice(iconAssetUrl.pathname.length),
        ),
      handler: new CacheFirst({
        cacheName: "pvp-icon-templates",
        plugins: [
          new ExpirationPlugin({
            maxEntries: 4,
          }),
        ],
      }),
    },
    ...ownOriginCache,
  ],
});

// Files the shared caches dropped, or never had
serwist.setCatchHandler(async ({ request }) => {
  const cached = await caches.match(request.url, {
    cacheName: CAFE_PAGE_CACHE,
  });

  return cached ?? Response.error();
});

serwist.addEventListeners();
