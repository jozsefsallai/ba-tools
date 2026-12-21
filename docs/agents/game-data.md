# Game data and syncs

Read this before touching the Prisma schema, a `pnpm game-data` command, a Trigger sync task, or anything in `src/lib/game-data/`.

## Database

Static game data lives in PlanetScale Postgres (reached through Neon's serverless driver, `@prisma/adapter-neon`), and the site only reads it; the syncs are the only writers. The database is ours (AronaBot shares it), and `prisma/schema.prisma` is the source of truth. There are no migration files. To change the schema, edit `schema.prisma`, check what would run with `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`, then apply it with `pnpm run db:push`. Import the client through `~prisma`.

Deployments connect through PgBouncer's port, `6432`: the database takes only 25 connections, about 10 of them PlanetScale's own, and the build's prerender workers open more than that on the direct port `5432`.

Students are fetched server-side in the root layout and provided through `StudentsProvider`, so pages don't fetch them again. The layout's students and skill card variants are cached for an hour (`unstable_cache`, tags in `src/lib/data/layout-cache.ts`). The syncs that change them run outside Next and can't clear that cache, so content managers clear it with the sidebar's Admin → Invalidate DB Cache link (`GET /api/admin/revalidate-game-data`, which redirects back).

## mx-data-sync

The syncs read the game files through the private `mx-data-sync` submodule (`vendor/mx-data-sync`, `update = none` in `.gitmodules`, so a plain `git submodule update` skips it). To set it up locally, with access to the repo:

```bash
git submodule update --init --checkout vendor/mx-data-sync
pnpm --dir vendor/mx-data-sync install
```

Trigger builds fetch it with a token in `scripts/trigger-prebuild.sh`. The shape the site expects from it is `src/lib/game-data/contract.ts`; reuse its types instead of declaring new ones. mx-data-sync's own README documents the file formats.

`pnpm game-data` lists the syncs; run one with `pnpm game-data <command> [options]`. Most also run as Trigger tasks (`src/trigger/`).

**Memory.** mx-data-sync decodes only the table fields listed in `TABLES` (`fields`, `vendor/mx-data-sync/src/tables/tables.ts`), one row at a time, and reads the story scripts a group at a time. Reading a field that isn't listed throws, naming the list to add it to. The syncs that need more than Trigger's default small-1x (0.5 GB) set a `machine` (skills and stories 1 GB, missions 2 GB for the route solver, images 4 GB with one student rendered at a time per 2 GB), and the game data tasks retry a run that ran out of memory on a larger machine (`retryOnLargerMachine`, `src/trigger/lib/retry.ts`).

## Tables

`Student`, `Skill`, `StudentSkill`, `StudentSkillText`, `SkillEffect`, `SkillEffectText`, `Gift`, `Mission`, `Banner`, `GameBanner`, plus the synced tables below.

- **`Skill`** is the legacy SchaleDB-seeded model, kept until AronaBot moves off it. `StudentSkill` (with its texts and effects) comes from the game data via `pnpm game-data skills` / `sync-student-skills`; its description markup is documented on `SkillTextData` in `contract.ts`. See [students.md](students.md) for what reads it.
- **`Mission`** and **`Banner`** are AronaBot's own tables. `CampaignMission` is ours (see [missions.md](missions.md)).
- **`StudentBondStory`** lists each student's relationship story episodes (titles in every language, the bond rank each opens at, and which one unlocks the memorial lobby or is the bond gear's), via `pnpm game-data bond-stories` / `sync-bond-stories`. JP decides the episodes and unlocks; EN/TW/TH titles are Global's. Shown on the student page and in `GET /api/v1/students/:id` / `get_student`.
- **`GameItem`** holds every released item, equipment piece and currency on JP or Global, via `pnpm game-data items` / `sync-game-items`. JP's rows win; Global adds the items only it has and the EN/TW/TH names. Rows are keyed by the game's `ParcelType` and id; `ParcelType`, `ItemCategory` and `EquipmentCategory` mirror the game's enums (`ItemCategory` also has Global's `MonthlyBonus`), and rarity uses `ItemRarity`. Both this sync and the missions sync only add or update rows. Query it by the ids a page needs (`getGameItems`), never whole. Icons come from the image sync (`v2/images/item-icons/`).
- **`Furniture`** lists the cafe furniture students interact with (placing a piece makes them more likely to visit), via `pnpm game-data furniture` / `sync-furniture`, for the Cafe Visit Tracker. JP decides the pieces and their students; EN/TW/TH names are Global's, and `isReleasedGlobal` says whether Global has the piece. `studentIds` holds `Student.id`s, matched by `schaleDbId` from the game's character ids (both forms of a dual-form student are listed); pieces none of whose students are in `Student` yet are skipped, so a new student's furniture needs another run after the student is added. The sync only adds or updates rows. It's small (about 215 rows), so `getInteractiveFurniture()` (`src/lib/data/furniture.server.ts`) reads it whole, cached like the layout's game data (the `furniture` tag, cleared by Invalidate DB Cache). Icons come from the image sync (`v2/images/furniture-icons/{lowercased iconName}.png`).
- **`UpcomingContent`** caches JP's raid seasons, events and story chapters, via `pnpm game-data upcoming` / `sync-upcoming-content` (weekly after JP maintenance; `TRIGGER_SECRET_KEY` lets the roadmap admin page start it, and a manual run cancels the pending maintenance checks). See Roadmap suggestions below.

## Gift preferences

The `seed-gifts` Trigger task creates `Gift` rows from SchaleDB's items and sets each student's adored/loved/liked gifts by matching tags. Gift tags come from the JP game files (`listFavorItems` in mx-data-sync) when it can read them, otherwise from SchaleDB, which adds a new student's unique tags to its gifts late. Students not on SchaleDB yet are passed in the payload (`list-new-students` output). The run's `incompleteStudents` lists students whose unique tags no gift has, so their gifts need another run.

## Roadmap suggestions

The roadmap editor's "Add" form suggests what comes after the newest roadmap item of a kind (`src/lib/roadmap/suggestions.ts`), from `UpcomingContent`. Dates are Global's own when its files have them, otherwise projected from JP. Bosses the game names by code (`EN0023`) are mapped to roadmap enums there, so a new boss needs a new entry. A main story chapter released in parts is suggested part by part: from Global's per-episode dates, or on JP from the episodes the files have beyond the ones the roadmap's items count (`Scenario.episodeCount`). `Scenario.label` holds the chapter's number (`Act 2, Volume 2, Chapter 1, Part 1`) and is shown above its `name`. Bonus campaigns aren't in the game files.

## AronaBot banners

The bot's `/gacha` banners (`Banner`) follow the `GameBanner` table: Global gets the banners running now, JP the newest set (selectable pickups and 2★ pickups are skipped). `aronabot-sync-banners` (`src/trigger/aronabot-sync-banners.ts`) runs daily after Global's 02:00 UTC banner start and 10 minutes after the last `GameBanner` change (debounced, `onGameBannersChanged` in `src/lib/game-banners.server.ts`).

Regions whose pickups differ get new banners, and their recruitment points and total pulls are reset in AronaBot's Redis (`ARONABOT_REDIS_URL`). Then one announcement covering them is posted and published in the bot's Announcement channel (`ARONABOT_DISCORD_TOKEN`, `ARONABOT_ANNOUNCEMENT_CHANNEL_ID`), which forwards it to followers. These env vars belong on the Trigger deployment.
