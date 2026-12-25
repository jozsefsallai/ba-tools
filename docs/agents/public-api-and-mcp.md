# Public API and MCP server

Read this before adding or changing an endpoint in `src/app/api/v1/`, an MCP tool, or a Convex function the API calls. The rule that matters most: **REST routes and MCP tools both call the services in `src/lib/public-api/resources/`.** New logic goes there, never in a route or a tool, and every new endpoint gets its tool.

## REST API (v1)

Route handlers live in `src/app/api/v1/`. `/api/students` is the legacy endpoint; keep it unchanged. Shared helpers are in `src/lib/public-api/`; Prisma reads shared with the MCP tools are in `src/lib/data/`.

- **Public** routes (game data, public timelines/rosters, PVP stats) use `publicRoute`.
- **User** routes under `/api/v1/me` use `userRoute`, which accepts only Clerk API keys (`auth({ acceptsToken: "api_key" })`), never session cookies. Users manage keys in Clerk's UserProfile (API keys tab, enabled in the Clerk dashboard).
- **Convex bridge.** `authenticatedQuery`/`authenticatedMutation` (`convex/lib/auth.ts`) also accept optional `apiSecret` + `apiUserExternalId` args. `userQuery`/`userMutation` in `src/lib/public-api/convex.server.ts` fill them in, so every user function is callable from the API. Functions built with them must declare `args` (use `args: {}`), and callers without args pass `{}`. `API_BRIDGE_SECRET` must match on both deployments.
- **Rate limits.** Per-minute tiers in `src/lib/public-api/rate-limit.server.ts`, applied by `publicRoute` (per IP; pass `{ rateLimit: "search" }` for costly endpoints) and `userRoute` (per key owner, reads and writes separately). They use `@upstash/ratelimit` with the REST credentials of the Upstash database behind `REDIS_URL` (`UPSTASH_REDIS_REST_URL`/`TOKEN`); when unset or down, requests aren't limited. Update the docs' usage limits section when changing them.
- **Errors.** Throw `notFound`/`invalid`/`conflict`/`forbidden` from `convex/lib/errors.ts` (typed `ConvexError`s) in Convex functions, so the API can map them to HTTP statuses. Plain `Error` messages are hidden in production and become `500`.
- **Preference defaults.** Creating a timeline, formation or PVP match fills in what the request leaves out from the user's preferences, like the editors do (`src/lib/public-api/preference-defaults.ts`). Keep this in the services so REST, MCP and Plana agree.
- **Docs.** `docs/api/yaak.json` (a Yaak export; import it into Yaak, edit, re-export) plus Markdown pages in `docs/api/pages/`, served by `@yaakdoc/next` at `/developers` (built into the gitignored `public/developers`). Update the export whenever endpoints change.
  - Every object is described field by field in `docs/api/pages/models/`, every fixed set of values in `enums.md`, and rules that hold everywhere (ids, dates, `null` or missing, updates) in `conventions.md`. Nothing generates them, so **changing what an endpoint returns or accepts means updating its model page**, which covers the MCP tools too.
  - A request's description says what it does, its parameters, its body (required and optional fields), what it returns with a link to the model, and its MCP tool, followed by example responses. Don't explain fields there that the model page explains.
  - Pages link to each other with relative `.md` paths. Descriptions in `yaak.json` can't, so they use full URLs (`https://ba.joexyz.online/developers/models/students#student`).
  - `mcp.md` has a table of every tool with its endpoint and returned model, and the fields that `enrich.server.ts` adds.
  - Add every change that API or MCP users can notice to `changelog.md`, under a heading with the date it ships (newest first). Start each entry with a short bold name, and mark ones that can break existing code with **Heads up**.
  - The model pages repeat the limits and formats in `src/lib/mcp/field-docs.ts`, so change both.

## MCP server

Exposed at `/mcp` (streamable-http, Node.js runtime, SSE disabled), published at `https://ba.joexyz.online/mcp`; user docs in `docs/api/pages/mcp.md`.

- **Tools mirror the public API 1:1** (`search_students`, `list_formations`, `update_pvp_match`, ...).
- **`search_story`** is the one tool without an endpoint: it runs the story lookup Plana uses (`queryLore`, through `src/lib/public-api/resources/stories.server.ts`) and returns the labelled summaries and passages as plain text (`defineTool` passes string results through unescaped). Plana keeps its own persona-worded override.
- **Every request needs OAuth.** `clerkInstrumentHandler` (`@clerk/mcp-tools/next`) wraps the route with the options in `src/lib/mcp/auth.server.ts` and accepts only Clerk OAuth access tokens, never API keys. Clerk is the authorization server, with Client ID Metadata Documents (CIMD) on; `/.well-known/oauth-protected-resource/mcp` and `/.well-known/oauth-authorization-server` point clients to it. `discoverable: false` keeps the tool list behind sign-in too.
- **Tokens are bound to the server's URL.** The token's `aud` has to be exactly `resourceUrl`, and that URL has to be registered in the Clerk dashboard (Agents, MCP servers) of the same instance. It's `https://ba.joexyz.online/mcp`, or `http://localhost:3000/mcp` in development; set `MCP_RESOURCE_URL` for any other port or domain, previews included. Changing the URL disconnects every client.
- **Clerk gets MCP analytics** (Agents, MCP Analytics): tool names, outcomes, latency, clients and user ids, never arguments or results. `clerkInstrumentServer` has to run before the tools are registered. Its own `submit_feedback` tool is off, since tools mirror the API.
- **Plana calls the same tools without the MCP server**, through a stand-in in `src/lib/ai/tools/index.server.ts` that relies on `registerTool`'s arguments and on `ctx.http.authInfo.extra.userId`. Check it when upgrading `@modelcontextprotocol/server`. `mcpUserId` can't use Clerk's `isClerkAuthInfo`, which rejects Plana's auth info.
- **Register tools with `defineTool`** (`src/lib/mcp/define-tool.ts`). It passes the signed-in user id, applies the per-user rate limits by `kind`, sets annotations, turns `ApiError`s into tool errors, and runs results through `src/lib/mcp/enrich.server.ts` (adds `...Label` in-game names beside enum fields and `name` to gift `{ id, count }` entries). Tool output only; the REST API keeps raw values.
- **Write-tool inputs come from Convex validators.** Mutation args live in `convex/lib/validators.ts` and are converted with `convexToZodShape` (`src/lib/mcp/convex-to-zod.ts`), so changing a mutation's args changes the tool schema too. Every field, nested ones included, needs a description in `src/lib/mcp/field-docs.ts`; `convexToZodShape`'s types fail the build on a missing one. Agents only learn what a field does from these, so say what it's for, its format and its limits.
