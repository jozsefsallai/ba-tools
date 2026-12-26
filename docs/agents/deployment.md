# Deployment and environment

Read this before changing the build, `deploy.sh`, `src/lib/deployment.ts` or the hosting setup, or when an env var is missing.

## Build

The site is hosted on Railway; it used to be on Vercel, and the build still works there. The build command is `bash deploy.sh` on both. Production builds (`VERCEL_ENV` or `RAILWAY_ENVIRONMENT_NAME` is `production`) run `convex deploy --cmd 'pnpm run build'`, so the Convex functions deploy with the site (needs `CONVEX_DEPLOY_KEY`); previews just build. Production builds also upload the OCR assets (needs the `R2_*` variables) and the browser source maps (see [analytics.md](analytics.md)).

Code reads the host's environment and commit through `src/lib/deployment.ts`, never `VERCEL_*`/`RAILWAY_*` directly.

## Railway

The site runs as a Railway Website service built by Railpack (`bash deploy.sh`, then `pnpm start`; Node from `engines`), behind Railway's CDN. Its `production` environment counts as production, any other as a preview. On Railway, `deploymentId` is the commit, for version skew protection. The service settings that matter:

- **HTML caching: Never.** The CDN's cache key is just the URL, so a cached English page would skip the locale cookie's redirect to `/ja/...`. Static assets and API responses with `Cache-Control` still cache.
- **Healthcheck path** `/api/health`, and a draining time of about 60 seconds, so streaming Plana replies and their `after()` saves finish before the old deployment stops.
- **`MALLOC_ARENA_MAX=2`**, which keeps glibc's allocator (sharp's image optimization, the native image libraries) from growing the memory, and Railway bills memory.

## Environment variables

`.env.example` lists them all. The ones with behavior worth knowing:

- `NEXT_PUBLIC_IMAGE_CDN_URL`: required at startup and build (`next.config.ts` throws without it). Use `https://ba.cdn.nimblebun.works` locally.
- `MAINTENANCE_MODE`: optional, `true` closes the site ([Maintenance mode](#maintenance-mode)).
- `DATABASE_URL`: PlanetScale Postgres, used by Next.js and the Prisma config. Deployments use PgBouncer's port (see [game-data.md](game-data.md)).
- `NEXT_PUBLIC_CONVEX_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_JWT_ISSUER_DOMAIN`: required.
- `MCP_RESOURCE_URL`: optional, the MCP server's public URL when it isn't the default ([public-api-and-mcp.md](public-api-and-mcp.md)).
- `API_BRIDGE_SECRET`: must match the same variable on the Convex deployment; `/api/v1/me/*` uses it to act for API key owners.
- `ANTHROPIC_API_KEY`: optional, PVP opponent name recognition ([pvp.md](pvp.md)).
- `TRIGGER_SECRET_KEY`: optional, lets the roadmap admin page start `sync-upcoming-content`.
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`: optional, `/api/v1` rate limits; unset means no limits.
- `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`: optional analytics. `POSTHOG_PERSONAL_API_KEY`, `POSTHOG_PROJECT_ID`: optional, build-time source map upload.
- `NEXT_PUBLIC_KIKOE_URL`, `NEXT_PUBLIC_KIKOE_PROJECT_KEY`: optional, the Feedback button ([feedback.md](feedback.md)). Both are read at build time.
- `NEXT_PUBLIC_PLANA_AI_ENABLED`, `UPSTASH_VECTOR_REST_URL`, `UPSTASH_VECTOR_REST_TOKEN`: Plana AI ([plana-ai.md](plana-ai.md)). Chat provider keys come from Plana's BYOK settings UI.
- `ARONABOT_*`: belong on the Trigger deployment ([game-data.md](game-data.md)).

## Maintenance mode

With `MAINTENANCE_MODE=true`, `src/proxy.ts` answers every page with `src/app/maintenance/[locale]` and a 503, at the URL that was asked for. It's read at runtime: on Railway the redeploy that a variable change triggers is enough, without a new build.

- **Super users and maintainers get the normal site** after signing in from that page. Roles aren't in the session token, so the proxy asks Clerk for the user and keeps the answer for a minute (`src/lib/auth/staff-access.server.ts`). So a new or removed role can take a minute to count, and if Clerk can't be reached, only staff checked within that minute get in.
- **Only pages are closed**, including their `.rsc` data and paths with a dot in a param. A new locale has to be added to the proxy's `matcher` too, which can't be computed. `/api`, `/mcp`, `/developers` and static files keep working, and so does Convex for tabs that were already open. Don't rely on it to stop writes during a data migration.
- **The page has its own root layout**, without the game data database or Convex, so it works while those are down. Keep it that way.

## PWA

Serwist builds the service worker from `src/sw.ts` into `public/sw.js`. It's disabled in development.

## Native module (Go/WASM)

`native/` is a standalone Go module compiled with **TinyGo** (not standard Go). It exposes `NativeModules.simulateInventoryManagement`, which counts every layout of the remaining items exactly (broken-profile DP, `native/inventory-management/solver.go`; every layout equally likely). Tests compare it with brute force: `cd native && go test ./...`.

The output, `public/wasm/main.wasm` and `public/wasm/wasm_exec.js` (TinyGo shim), is committed. Rebuild only when changing Go code: `sh build-native-modules.sh` (dev) or `sh build-native-modules.sh --prod`. It's loaded in a Web Worker (`src/workers/native-modules.ts`) to keep the main thread free.
