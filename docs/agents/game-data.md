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

The skills, bond stories, Engrave, missions and upcoming content syncs refuse to save when Global's files couldn't be read (`requireGlobal`), because saving replaces the rows and would lose what Global adds: its texts, release flags and dates. The items, furniture and gifts syncs already fail while extracting.

**Memory.** mx-data-sync decodes only the table fields listed in `TABLES` (`fields`, `vendor/mx-data-sync/src/tables/tables.ts`), one row at a time, and reads the story scripts a group at a time. Reading a field that isn't listed throws, naming the list to add it to. The syncs that need more than Trigger's default small-1x (0.5 GB) set a `machine` (skills and stories 1 GB, missions 2 GB for the route solver, images 4 GB with one student rendered at a time per 2 GB), and the game data tasks retry a run that ran out of memory on a larger machine (`retryOnLargerMachine`, `src/trigger/lib/retry.ts`).

## After a game update

- `pnpm game-data check` lists what JP and Global changed since the last syncs, by step, and which steps need a full sync. It saves nothing.
- `pnpm game-data update` runs every sync the changes need, in order: students, gifts, skills, bond stories, Engrave, items, furniture, the cafe planner's models, the students' models, missions, upcoming content, stories, images, audio. `--dry-run` only lists them.

Both take `--only` and `--skip` (step ids, comma separated), and exit with 1 when something needs attention.

In a terminal they open a full screen view (Ink, `scripts/lib/updates/tui/`) and print the plain report when it closes. `--plain` prints line by line instead, which is also what happens without a terminal or in CI: the report goes to stdout and progress to stderr. `--quiet` is `--plain` without the progress, for automated runs. `--verbose` lists every change in the printed report. Changed rows come with their old and new values (`field-diff.ts` cuts them down to what differs and shows stray whitespace as `␣`); stories, images and audio are only compared by checksum, so they have none. When a check in the full screen view finds updates, `u` applies them all. It still asks about new students, names and full syncs, and checks everything again with the real ids if there are new students. `run.ts` holds the run itself and talks to either through `UpdateUi` (`types.ts`), so a new question or status needs both. While the full screen view is open, print through `logger`, never `console`.

The code is in `scripts/lib/updates/`: each step's `plan()` compares the extracted rows with the database (or the CDN, or the story index) and returns the changes with an `apply()`, so a new sync needs a step in `steps.ts`.

`update` asks everything before it changes anything, then runs unattended. A failed step doesn't stop the others, except for the students, which the rest refer to.

- **New JP students**: it asks for the base variant, the names in every language and the student ID. JP's files have the Japanese and Korean names; the others are suggested from the base student and from other alts of the kind. Outside a terminal, new students are skipped. If the students step is skipped, so are the steps that would save something for a new student.
- **Global releases**: the student gets Global's names, English profile and release flags. Names that differ from the ones entered at JP release are confirmed first; outside a terminal that takes `--yes`, and without it the student is left for another run, since a release is only noticed once. The limited, fest, welfare and archive flags are copied from JP's, since Global's files only keep recent banners.
- **Existing students**: names, voice actor, height, `devName` and the limited flags are never overwritten otherwise, because some were corrected by hand and the files can't tell archive students apart.
- **Full syncs**: when at least half of a step's rows changed (in steps with 20 or more), nothing was recorded yet, or missions or many story passages would be deleted, it asks first (`--yes` accepts all of them). Missions also save the items they drop, even when the items step is skipped. Images and audio, skills and bond stories can be synced for only the new students instead.

A new school or club has to be added to the enums in `schema.prisma` first; students who need one are reported and left out.

**How image changes are found.** The image sync publishes `v2/images/sources.json` (`ImageSources`): a checksum per student of the game files its images come from, and one for the shared icons. It's uploaded last and leaves out students with failures, so those show up again. What it has no checksum for is listed as "not recorded" rather than changed: the published images may well be current. Runs with `--no-lobby-stills`, `--no-spine-sprites`, `--no-memorial-lobbies` or `--no-overwrite` don't record it, nor does the Trigger task. After changing what's published for students, raise `FORMAT_VERSION` in `vendor/mx-data-sync/src/assets/image-sources.ts` so everyone counts as changed. A lobby whose prefab alone changes goes unnoticed.

## Tables

`Student`, `Skill`, `StudentSkill`, `StudentSkillText`, `SkillEffect`, `SkillEffectText`, `Gift`, `Mission`, `Banner`, `GameBanner`, plus the synced tables below.

- **`Skill`** is the legacy SchaleDB-seeded model. AronaBot no longer uses it and `pnpm game-data update` doesn't fill it; only `seed-students` still does. `StudentSkill` (with its texts and effects) comes from the game data via `pnpm game-data skills` / `sync-student-skills`; its description markup is documented on `SkillTextData` in `contract.ts`. See [students.md](students.md) for what reads it.
- **`Mission`** and **`Banner`** are AronaBot's own tables. `CampaignMission` is ours (see [missions.md](missions.md)).
- **`StudentBondStory`** lists each student's relationship story episodes (titles in every language, the bond rank each opens at, and which one unlocks the memorial lobby or is the bond gear's), via `pnpm game-data bond-stories` / `sync-bond-stories`. JP decides the episodes and unlocks; EN/TW/TH titles are Global's. Shown on the student page and in `GET /api/v1/students/:id` / `get_student`.
- **`EngraveStep`** and **`StudentEngrave`** hold Mindscape Bloom, via `pnpm game-data engrave` / `sync-engrave`. Code, tables and the API use the game files' name, Engrave, because the English name will likely change when Global gets it; only user-facing text says Mindscape Bloom.
  - The steps' costs, icons and names are the same for every student, so they're stored once (46 rows). A student has only the bonuses, the material ids of their attack type and the eleph of step 46. The extraction fails (`EngraveShapeError`) if a game update makes them differ between students.
  - Step 46 raises the EX skill to level 6 and exists for only a few students (`unlocksExLevel6`).
  - JP and KR names are JP's, EN/TW/TH names Global's. While those are `null`, English comes from our own translations (`tools.students.detail.engrave`, `common.engraveStage`; `src/lib/engrave-names.ts`), so Global's official names replace ours at the first sync that has them. The stat names (`common.engraveStat`) always come from the translations.
  - Percentages are stored in hundredths of a percent; `src/lib/engrave.ts` turns them into what's shown.
  - The step icons (`v2/images/engrave-icons/`) are cut from a UI atlas by the image sync, as part of the shared icons. So are the second and third stage's backgrounds (`v2/images/engrave-backgrounds/`).
  - The first stage's background is the student's own (`v2/images/students/backgrounds/`), published with their portrait. It's left out of the student's checksum in `sources.json`, so `pnpm game-data check` doesn't notice when only that changes.
- **`GameItem`** holds every released item, equipment piece and currency on JP or Global, via `pnpm game-data items` / `sync-game-items`. JP's rows win; Global adds the items only it has and the EN/TW/TH names. Rows are keyed by the game's `ParcelType` and id; `ParcelType`, `ItemCategory` and `EquipmentCategory` mirror the game's enums (`ItemCategory` also has Global's `MonthlyBonus`), and rarity uses `ItemRarity`. Both this sync and the missions sync only add or update rows. Query it by the ids a page needs (`getGameItems`), never whole. Icons come from the image sync (`v2/images/item-icons/`).
- **`Furniture`** lists the cafe furniture students interact with (placing a piece makes them more likely to visit), via `pnpm game-data furniture` / `sync-furniture`, for the Cafe Visit Tracker. JP decides the pieces and their students; EN/TW/TH names are Global's, and `isReleasedGlobal` says whether Global has the piece. `studentIds` holds `Student.id`s, matched by `schaleDbId` from the game's character ids (both forms of a dual-form student are listed); pieces none of whose students are in `Student` yet are skipped, so a new student's furniture needs another run after the student is added. The sync only adds or updates rows. It's small (about 215 rows), so `getInteractiveFurniture()` (`src/lib/data/furniture.server.ts`) reads it whole, cached like the layout's game data (the `furniture` tag, cleared by Invalidate DB Cache). Icons come from the image sync (`v2/images/furniture-icons/{lowercased iconName}.png`).
- **The cafe planner** has no table: `pnpm game-data cafe` publishes its furniture, models and a manifest to the CDN. See [cafe-planner.md](cafe-planner.md).
- **The students' 3D models** have none either: `pnpm game-data student-models` publishes them with their animations. See [student-models.md](student-models.md).
- **`UpcomingContent`** caches JP's raid seasons, events and story chapters, via `pnpm game-data upcoming` / `sync-upcoming-content` (weekly after JP maintenance; `TRIGGER_SECRET_KEY` lets the roadmap admin page start it, and a manual run cancels the pending maintenance checks). See Roadmap suggestions below.

## Gift preferences

`pnpm game-data update` takes gifts, tags and preferences from the game files alone (`src/lib/game-data/gifts.server.ts`). `Gift.isLovedByEveryone` is only set when a gift is created.

The `seed-gifts` Trigger task creates `Gift` rows from SchaleDB's items and sets each student's adored/loved/liked gifts by matching tags. Gift tags come from the JP game files (`listFavorItems` in mx-data-sync) when it can read them, otherwise from SchaleDB, which adds a new student's unique tags to its gifts late. Students not on SchaleDB yet are passed in the payload (`list-new-students` output). The run's `incompleteStudents` lists students whose unique tags no gift has, so their gifts need another run.

## Roadmap suggestions

The roadmap editor's "Add" form suggests what comes after the newest roadmap item of a kind (`src/lib/roadmap/suggestions.ts`), from `UpcomingContent`. Dates are Global's own when its files have them, otherwise projected from JP. Bosses the game names by code (`EN0023`) are mapped to roadmap enums there, so a new boss needs a new entry. A main story chapter released in parts is suggested part by part: from Global's per-episode dates, or on JP from the episodes the files have beyond the ones the roadmap's items count (`Scenario.episodeCount`). `Scenario.label` holds the chapter's number (`Act 2, Volume 2, Chapter 1, Part 1`) and is shown above its `name`. Bonus campaigns aren't in the game files.

## AronaBot banners

The bot's `/gacha` banners (`Banner`) follow the `GameBanner` table: Global gets the banners running now, JP the newest set (selectable pickups and 2★ pickups are skipped). `aronabot-sync-banners` (`src/trigger/aronabot-sync-banners.ts`) runs daily after Global's 02:00 UTC banner start and 10 minutes after the last `GameBanner` change (debounced, `onGameBannersChanged` in `src/lib/game-banners.server.ts`).

Regions whose pickups differ get new banners, and their recruitment points and total pulls are reset in AronaBot's Redis (`ARONABOT_REDIS_URL`). Then one announcement covering them is posted and published in the bot's Announcement channel (`ARONABOT_DISCORD_TOKEN`, `ARONABOT_ANNOUNCEMENT_CHANNEL_ID`), which forwards it to followers. These env vars belong on the Trigger deployment.
