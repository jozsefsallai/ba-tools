# AGENTS.md

Joe's Blue Archive Tools is a collection of tools and game data for Blue Archive players. It's a Next.js 16 (App Router) app with Convex for user data, a Postgres database of game data that the site only reads (Prisma), Clerk for auth, Trigger.dev tasks that sync the game files, and Biome for linting and formatting. It's deployed to Railway (it used to be on Vercel, and the build still supports both).

In user-facing text, the name is always "Joe's Blue Archive Tools", never "BA Tools" or "Blue Archive Tools". The only exceptions are the PWA's `short_name` and `appleWebApp.title`, which are "BA Tools" on purpose.

## Commands

```bash
pnpm install                  # install deps
pnpm dev                      # Next.js + Convex dev in parallel
pnpm run dev:frontend         # Next.js only
pnpm run dev:backend          # Convex only
pnpm build                    # prisma generate, then next build
pnpm lint                     # biome lint (lint:fix to apply fixes)
pnpm format                   # biome format . --write
pnpm run db:generate          # regenerate the Prisma client
pnpm run db:push              # apply schema.prisma to the game data DB (see game-data.md)
pnpm game-data                # list the game data syncs; run one with pnpm game-data <command>
pnpm run translations:check   # validate locale files against English
```

**There is no test suite.** To verify a change, run `npx tsc --noEmit` and `pnpm lint`. For a single file: `npx biome check src/path/to/file.ts --write`.

**Setup.** Copy `.env.example` to `.env.local`. `NEXT_PUBLIC_IMAGE_CDN_URL` is required even to start (use `https://ba.cdn.nimblebun.works`). The game data syncs also need the private `vendor/mx-data-sync` submodule ([docs/agents/game-data.md](docs/agents/game-data.md)).

## Where things live

- `src/app/[locale]/`: pages. `src/app/api/v1/`: the public REST API. `/mcp`: the MCP server.
- `src/lib/public-api/resources/`: the services that the REST API, the MCP tools and Plana AI all call.
- `convex/`: all signed-in user data (formations, timelines, rosters, PVP, gifts, cafe layouts, preferences). Separate deployment, real-time.
- `prisma/` and `src/lib/data/`: the game data database and the reads shared across pages, API and MCP.
- `scripts/game-data.ts`, `src/trigger/`, `vendor/mx-data-sync/`: the syncs that read the game files.
- `src/workers/`: Web Workers (screenshot scanning, the WASM module).
- `src/components/common/`: shared components. Anything not tied to one feature goes here, not in a route's `_components`.

### Import aliases

Always use these, never the raw generated paths.

| Alias           | Resolves to                                           |
| --------------- | ----------------------------------------------------- |
| `@/*`           | `src/*`                                               |
| `~convex/*`     | `convex/_generated/*`                                 |
| `~prisma`       | `src/lib/db/client.ts` (re-exports the Prisma client) |
| `~convex-lib/*` | `convex/lib/*` (shared Convex validators)             |

## Rules

- **Don't edit generated code:** `convex/_generated/` (from `convex dev`/`convex deploy`) and `src/lib/db/generated/` (from `prisma generate`).
- **The site never writes to the game data database**; only the syncs change its rows. Schema changes go through `prisma/schema.prisma` and `db:push` ([game-data.md](docs/agents/game-data.md)).
- **Students come from `StudentsProvider`**, filled once by the root layout. Don't fetch them per page unless there's no other way.
- **API, MCP and Plana share their logic.** Put it in `src/lib/public-api/resources/`, never in a route or a tool, and add the MCP tool alongside a new endpoint. Read [public-api-and-mcp.md](docs/agents/public-api-and-mcp.md) first.
- **Convex functions throw typed errors** (`notFound`, `invalid`, `conflict`, `forbidden` from `convex/lib/errors.ts`). Plain `Error` messages become a hidden `500` in production.
- **Keep `reactStrictMode: false`.** The Spine renderer breaks under Strict Mode's double invocation.
- **Translations:** edit English in `src/i18n/translations/en/`; other locales come from Crowdin, so only edit them when the user asks. Use `useTranslations()` without a namespace and full key paths. Renaming a key loses its translations. English URLs are unprefixed, Japanese ones are under `/ja`.
- **Shadcn components** are added with `npx shadcn@latest add <component>`, not by hand. `src/components/ui/` is excluded from Biome.
- **A new external origin** (script, frame, fetch) needs adding to the CSP in `next.config.ts` (`cspDirectives`).
- **Roles** (`isSuperUser`, `isMaintainer`, `canAccessPlanaAI`) come only from Clerk public or private metadata, never `unsafeMetadata`.
- **Show users' names with `useCurrentUser()`**, never Clerk's `firstName`/`fullName` ([auth.md](docs/agents/auth.md) explains why).
- **Product analytics** go through `track()`, fired after the action succeeds, with every event documented in `ANALYTICS.md`. No user-written text or ids of the user's own items in properties ([analytics.md](docs/agents/analytics.md)).
- **Read the host's environment through `src/lib/deployment.ts`**, never `VERCEL_*` or `RAILWAY_*` directly.

## Code style

Follow [docs/code-style.md](docs/code-style.md), and read it before writing or cleaning up code. Biome checks only part of it. The short version:

- **Airy code.** Empty lines around multi-line statements, before commented statements, between groups of different hooks and between multi-line JSX siblings.
- **File order.** Imports, then `SCREAMING_SNAKE_CASE` constants, then types, then code. No constants or types inside functions.
- **Types.** `type`, not `interface`. Reuse or derive existing types (Prisma, Convex `Doc` and validators, `src/lib/game-data/contract.ts`). Props with more than two fields get a named `...Props` type.
- **Functions.** Named functions are `function` declarations, handlers inside components included; arrows only as arguments and inline values.
- **No nested ternaries.** Use early returns, a lookup object or a component.
- **Few comments.** Only the non-obvious why and the models behind complex logic.
- **Writing.** Three dots (`...`), never the ellipsis character. PVP in capitals, never PvP.

Biome formats with every object and array entry on its own line and braces on every `if` and loop. To tidy code after a change, use the `tidy-code` skill (`.agents/skills/tidy-code/SKILL.md`).

## Topic docs

Read the matching doc before working in one of these areas. They hold the constraints and reasons the code doesn't show.

| Doc                                                          | Read before working on                                                                                                  |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| [game-data.md](docs/agents/game-data.md)                     | the game data database, syncs and Trigger tasks, mx-data-sync, game items, gifts, roadmap suggestions, AronaBot banners |
| [students.md](docs/agents/students.md)                       | skill effect filters, skill card variants, the sprite gallery                                                           |
| [missions.md](docs/agents/missions.md)                       | `/missions`, the route solver, mission maps                                                                             |
| [memorial-lobbies.md](docs/agents/memorial-lobbies.md)       | the lobby viewer and page, talks, videos, share stills, voice lines and BGM                                             |
| [screenshot-scanning.md](docs/agents/screenshot-scanning.md) | the inventory scanner, gift scanning, recruitment screenshot import, roster scanning                                    |
| [pvp.md](docs/agents/pvp.md)                                 | PVP season statistics, opponent name recognition                                                                        |
| [game-accounts.md](docs/agents/game-accounts.md)             | game accounts, the migration page, and anything that creates or edits a roster, tracker, PVP log or gift inventory      |
| [cafe-visits.md](docs/agents/cafe-visits.md)                 | the cafe visit tracker: cycles, invites, interactive furniture statistics                                               |
| [cafe-studio.md](docs/agents/cafe-studio.md)                 | Cafe Studio: its models and manifest, the renderer, automatic placement, saving and offline use                         |
| [student-models.md](docs/agents/student-models.md)           | the students' 3D models and animations, and anything that shows them                                                    |
| [public-api-and-mcp.md](docs/agents/public-api-and-mcp.md)   | `/api/v1`, MCP tools, rate limits, the API docs                                                                         |
| [plana-ai.md](docs/agents/plana-ai.md)                       | the Plana AI chat, drawing Plana                                                                                        |
| [auth.md](docs/agents/auth.md)                               | Clerk, the user webhook, display names, roles                                                                           |
| [analytics.md](docs/agents/analytics.md)                     | PostHog events, consent, source maps                                                                                    |
| [feedback.md](docs/agents/feedback.md)                       | the Feedback button, the vendored Kikoe SDK                                                                             |
| [translations.md](docs/agents/translations.md)               | locale routing, the Crowdin workflow                                                                                    |
| [deployment.md](docs/agents/deployment.md)                   | the build, Railway, env vars, the PWA, the Go/WASM module                                                               |

## Keeping these docs current

This file is loaded into every session, so it only holds what applies across the repo. When you learn something about one feature, write it in that feature's topic doc, or start a new doc and add it to the table above. Don't add it here. Write down constraints, reasons and traps that the code doesn't make obvious; leave out what reading the code already tells you. When a line turns out to be wrong or stale, fix it or delete it.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
