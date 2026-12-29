import { readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import createMDX from "@next/mdx";
import { PosthogWebpackPlugin } from "@posthog/webpack-plugin";
import withSerwistInit from "@serwist/next";
import { createNextYaakdoc } from "@yaakdoc/next";
import type { NextConfig } from "next";
import {
  PHASE_DEVELOPMENT_SERVER,
  PHASE_PRODUCTION_BUILD,
} from "next/constants";
import createNextIntlPlugin from "next-intl/plugin";
import { deploymentCommitSha } from "@/lib/deployment";
import { ITEM_ICON_CATALOG_FORMAT } from "@/lib/inventory-scan/catalog-format";
import { PVP_ICON_CATALOG_FORMAT } from "@/lib/pvp/icon-catalog-format";

const IMAGE_CDN_URL = process.env.NEXT_PUBLIC_IMAGE_CDN_URL;
const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";
const UNITY_GAME_ORIGIN = "https://cdn.nimblebun.works";
const OG_ASSET_QUERY = /[?&]og-asset(?:&|$)/;
const CATALOG_ASSET_PATTERN = /^[a-f0-9]{16}\.bin$/;

// Next starts a static generation worker per core (minus one), each holding
// over half a gigabyte, which runs a many-core machine out of memory.
const BUILD_WORKERS = Math.max(1, Math.min(8, availableParallelism() - 1));

type CspSource = string | null | undefined | false;

const withSerwist = withSerwistInit({
  swSrc: "src/sw.ts",
  swDest: "public/sw.js",
  globPublicPatterns: [
    "icons/*",
    "apple-touch-icon.png",
  ],
  exclude: [
    /./,
  ],
  additionalPrecacheEntries: [
    {
      url: "/manifest.webmanifest",
      revision: deploymentCommitSha() ?? Date.now().toString(),
    },
  ],
  disable: process.env.NODE_ENV === "development",
});

const withNextIntl = createNextIntlPlugin();

const withYaakdoc = createNextYaakdoc({
  path: "/developers",
  export: "./docs/api/yaak.json",
  configFile: "./docs/api/yaakdoc.config.json",
});

if (!IMAGE_CDN_URL) {
  throw new Error("NEXT_PUBLIC_IMAGE_CDN_URL is not set");
}

const imageCdnUrl = new URL(IMAGE_CDN_URL);
const isDev = process.env.NODE_ENV === "development";

function originOf(value: string | undefined) {
  if (!value) {
    return null;
  }

  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function clerkFrontendApiOrigin() {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const encoded = key?.split("_")[2];

  if (!encoded) {
    return null;
  }

  const host = Buffer.from(encoded, "base64")
    .toString("utf8")
    .replace(/\$$/, "");

  return originOf(`https://${host}`);
}

const cdnOrigin = imageCdnUrl.origin;
const convexOrigin = originOf(process.env.NEXT_PUBLIC_CONVEX_URL);
const clerkOrigin = clerkFrontendApiOrigin();
const kikoeOrigin = originOf(process.env.NEXT_PUBLIC_KIKOE_URL);

const posthogOrigin = originOf(
  process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com",
);

const posthogAssetsOrigin = posthogOrigin?.replace(
  /^https:\/\/([a-z]+)\.i\.posthog\.com$/,
  "https://$1-assets.i.posthog.com",
);

const posthogPersonalApiKey = process.env.POSTHOG_PERSONAL_API_KEY;
const posthogProjectId = process.env.POSTHOG_PROJECT_ID;

function posthogSourceMaps() {
  if (!posthogPersonalApiKey || !posthogProjectId) {
    return null;
  }

  return new PosthogWebpackPlugin({
    personalApiKey: posthogPersonalApiKey,
    projectId: posthogProjectId,
    host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    sourcemaps: {
      releaseName: "ba-tools",
      releaseVersion: deploymentCommitSha(),
      deleteAfterUpload: true,
    },
  });
}

function csp(directives: Record<string, CspSource[]>) {
  return Object.entries(directives)
    .map(([name, sources]) =>
      [
        name,
        ...sources.filter(Boolean),
      ].join(" "),
    )
    .join("; ");
}

const cspDirectives = {
  "default-src": [
    "'self'",
  ],
  "script-src": [
    "'self'",
    "'unsafe-inline'",
    "'unsafe-eval'",
    "'wasm-unsafe-eval'",
    "blob:",
    cdnOrigin,
    clerkOrigin,
    TURNSTILE_ORIGIN,
    UNITY_GAME_ORIGIN,
    posthogAssetsOrigin,
  ],
  "style-src": [
    "'self'",
    "'unsafe-inline'",
  ],
  "img-src": [
    "'self'",
    "data:",
    "blob:",
    "https:",
  ],
  "font-src": [
    "'self'",
    "data:",
  ],
  "media-src": [
    "'self'",
    "blob:",
    "data:",
    cdnOrigin,
  ],
  "connect-src": [
    "'self'",
    "data:",
    "blob:",
    cdnOrigin,
    convexOrigin,
    convexOrigin?.replace(/^http/, "ws"),
    clerkOrigin,
    "https://clerk-telemetry.com",
    UNITY_GAME_ORIGIN,
    posthogOrigin,
    posthogAssetsOrigin,
    kikoeOrigin,
    isDev && "ws:",
  ],
  "frame-src": [
    "https://www.youtube.com",
    "https://player.bilibili.com",
    TURNSTILE_ORIGIN,
  ],
  "worker-src": [
    "'self'",
    "blob:",
  ],
  "object-src": [
    "'none'",
  ],
  "base-uri": [
    "'self'",
  ],
  "form-action": [
    "'self'",
  ],
  "frame-ancestors": [
    "'self'",
  ],
};

const planaCspDirectives = {
  ...cspDirectives,
  "img-src": [
    "'self'",
    "data:",
    "blob:",
    cdnOrigin,
    "https://img.clerk.com",
  ],
};

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: csp(cspDirectives),
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "X-Frame-Options",
    value: "SAMEORIGIN",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
];

const planaHeaders = [
  {
    key: "Content-Security-Policy",
    value: csp(planaCspDirectives),
  },
];

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*": {
        condition: {
          query: OG_ASSET_QUERY,
        },
        loaders: [
          "./scripts/loaders/og-asset.cjs",
        ],
        as: "*.js",
      },
      "*.glsl": {
        loaders: [
          "./scripts/loaders/glsl.cjs",
        ],
        as: "*.js",
      },
    },
  },

  webpack(config, { dev, isServer }) {
    for (const rule of config.module.rules) {
      if (rule?.loader === "next-image-loader") {
        rule.resourceQuery.not.push(OG_ASSET_QUERY);
      }
    }

    config.module.rules.push({
      resourceQuery: OG_ASSET_QUERY,
      type: "javascript/auto",
      use: [
        "./scripts/loaders/og-asset.cjs",
      ],
    });

    config.module.rules.push({
      test: /\.glsl$/,
      type: "javascript/auto",
      use: [
        "./scripts/loaders/glsl.cjs",
      ],
    });

    const sourceMaps = !dev && !isServer && posthogSourceMaps();

    if (sourceMaps) {
      config.plugins.push(sourceMaps);
    }

    return config;
  },

  experimental: {
    cpus: BUILD_WORKERS,
    serverActions: {
      bodySizeLimit: "4mb",
    },
  },

  // strict mode messes with the Spine renderer
  reactStrictMode: false,

  deploymentId: process.env.RAILWAY_GIT_COMMIT_SHA,

  pageExtensions: [
    "js",
    "jsx",
    "md",
    "mdx",
    "ts",
    "tsx",
  ],

  images: {
    remotePatterns: [
      {
        protocol: imageCdnUrl.protocol.replace(":", "") as "http" | "https",
        hostname: imageCdnUrl.hostname,
        port: imageCdnUrl.port ?? "",
      },
      {
        protocol: "https",
        hostname: "github.com",
        pathname: "/*.png",
      },
    ],
  },

  serverExternalPackages: [
    "@resvg/resvg-js",
    "@napi-rs/image",
  ],

  async redirects() {
    return [
      {
        source: "/aoba-railing-simulator",
        destination: "/railroad-puzzle-solver",
        statusCode: 307,
      },
      {
        source: "/ja/aoba-railing-simulator",
        destination: "/ja/railroad-puzzle-solver",
        statusCode: 307,
      },
      {
        source: "/timelines",
        destination: "/timeline-visualizer",
        statusCode: 307,
      },
      {
        source: "/ja/timelines",
        destination: "/ja/timeline-visualizer",
        statusCode: 307,
      },
      ...[
        "",
        "/ja",
      ].flatMap((prefix) => [
        {
          source: `${prefix}/user/rosters`,
          destination: `${prefix}/rosters`,
          statusCode: 307 as const,
        },
        {
          source: `${prefix}/user/rosters/new`,
          destination: `${prefix}/rosters/new`,
          statusCode: 307 as const,
        },
        {
          source: `${prefix}/user/rosters/:rosterId`,
          destination: `${prefix}/rosters/edit/:rosterId`,
          statusCode: 307 as const,
        },
        {
          source: `${prefix}/user/recruitment/:path*`,
          destination: `${prefix}/recruitment-tracker/:path*`,
          statusCode: 307 as const,
        },
        {
          source: `${prefix}/cafe-planner/:path*`,
          destination: `${prefix}/cafe-studio/:path*`,
          statusCode: 307 as const,
        },
      ]),
      {
        source: "/api/og/:locale/cafe-planner",
        destination: "/api/og/:locale/cafe-studio",
        statusCode: 307,
      },
    ];
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        source: "/plana-ai/:path*",
        headers: planaHeaders,
      },
      {
        source: "/ja/plana-ai/:path*",
        headers: planaHeaders,
      },
      {
        source: "/api/students",
        headers: [
          {
            key: "Access-Control-Allow-Origin",
            value: "*",
          },
          {
            key: "Access-Control-Allow-Methods",
            value: "GET,OPTIONS",
          },
          {
            key: "Access-Control-Allow-Headers",
            value:
              "X-Requested-With, X-HTTP-Method-Override, Content-Type, Accept",
          },
        ],
      },
      {
        source: "/api/v1/:path*",
        headers: [
          {
            key: "Access-Control-Allow-Origin",
            value: "*",
          },
          {
            key: "Access-Control-Allow-Methods",
            value: "GET,POST,PATCH,DELETE,OPTIONS",
          },
          {
            key: "Access-Control-Allow-Headers",
            value: "Authorization, Content-Type",
          },
          {
            key: "Access-Control-Max-Age",
            value: "86400",
          },
        ],
      },
    ];
  },
};

const withMDX = createMDX({});

function readIconCatalogVersion(
  folder: string,
  format: number,
  errorMessage: string,
) {
  const catalog = JSON.parse(
    readFileSync(`.cache/pvp-ocr/v2/ocr/${folder}/manifest.json`, "utf8"),
  );

  if (catalog.format !== format || !CATALOG_ASSET_PATTERN.test(catalog.asset)) {
    throw new Error(errorMessage);
  }

  return catalog.asset.slice(0, -4);
}

export default async function configuration(
  phase: string,
  {
    defaultConfig,
  }: {
    defaultConfig: NextConfig;
  },
) {
  const config = {
    ...nextConfig,
  };

  if (phase === PHASE_PRODUCTION_BUILD || phase === PHASE_DEVELOPMENT_SERVER) {
    config.env = {
      NEXT_PUBLIC_PVP_ICON_VERSION: readIconCatalogVersion(
        "pvp-icons",
        PVP_ICON_CATALOG_FORMAT,
        "Invalid PVP icon catalog; run pnpm run ocr:assets",
      ),
      NEXT_PUBLIC_ITEM_ICON_VERSION: readIconCatalogVersion(
        "item-icons",
        ITEM_ICON_CATALOG_FORMAT,
        "Invalid item icon catalog; run pnpm run ocr:assets",
      ),
    };
  }

  return withYaakdoc(withSerwist(withNextIntl(withMDX(config))))(phase, {
    defaultConfig,
  });
}
