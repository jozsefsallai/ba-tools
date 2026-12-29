# Cafe visit tracker

Read this before working on `/cafe-visit-tracker`, `convex/cafeVisits.ts`, `src/lib/cafe-visits/`, the `/api/v1/me/cafe` endpoints or the `..._cafe_...` MCP tools. The screenshot import is covered in [screenshot-scanning.md](screenshot-scanning.md), and the `Furniture` table and its sync in [game-data.md](game-data.md).

A tracker's name and server come from its game account ([game-accounts.md](game-accounts.md)). Below, "account" means the `cafeAccount` record.

## Time

- **Cycles.** Visitors change at 04:00 and 16:00 JST (19:00 and 07:00 UTC). JP and every Global region reset at the same time, so the account's `gameServer` doesn't change the cycles. It only decides which students and furniture the pickers offer. A cycle is stored as `cycleStart`, its start in Unix ms. `src/lib/cafe-visits/cycles.ts` holds the arithmetic that Convex, the client and the scanner share.
- **Everything is recorded by cycle.** Invites have the cycle they were used in (`cycleStart`), furniture the cycles it was placed and removed in (`placedOn`, `removedOn`). Players use the day's invites in different cycles on purpose, and change furniture in both.
  - Convex only accepts times that fall exactly on a cycle start. The API service moves any time to its cycle's start first, so agents can send "now". Cycles before `FIRST_CAFE_CYCLE` (the game's release in Japan) are rejected.
  - `CyclePicker` (furniture) and `CycleJump` (visits page) offer the cycles that start on a calendar date in the browser's time zone. That's two, but not on every day: in US Pacific time a clock change gives a day one or three.
- **Furniture counts from the next cycle.** A cycle's visitors are picked when it starts, so furniture placed during a cycle counts from the one after it, through the cycle it's removed in (`placedCopies`).

## Rules the mutations enforce

- Each cafe has 1 to 5 visitors per cycle, and no student can be in both cafes in the same cycle. `saveVisits` upserts by cafe and cycle, so a re-import replaces what was saved before.
- Each cafe takes one `normal` invite and one `bonus` invite per day. `saveInvite` upserts by cafe, day and kind, moving the invite to the cycle it's saved with. An invite moves a student who's already in the other cafe and resets their headpat, so players send one back and forth: the same student can be a visitor and in all four of a day's invites, and nothing should reject that. Invites stay out of the visit statistics because the player chose those students.
- Student ids aren't checked against the game data, the same as in the other trackers outside PVP.

## Seeing the visitors in a layout

Each cafe of a cycle links to the Cafe Planner with its visitors and that cycle's invites, up to 7 in all. See [cafe-planner.md](cafe-planner.md).

## Adding a cafe

`CAFES` (`src/lib/cafe-visits/cafes.ts`) is the one list of cafe numbers: the Convex validators, API, MCP tools, statistics and pages all read it. Months built before a cafe was added have no entry for it, which counts as nothing recorded. Adding a number still leaves the two-column layouts (visits page, history) and the texts that say "both" or "two cafes" to adjust, and nothing yet lets servers or accounts have different numbers of cafes.

## Loading only what a page shows

Nothing reads an account's whole history at once, since years of logging run to megabytes and a Convex query re-sends its whole result after every change.

- **Visits page:** `getCycle` loads the selected cycle and that day's invites (both cycles', since the limit is per day; the ones from the other cycle are shown dimmed). The history pages through `listVisits` with `usePaginatedQuery`. The API's visit and invite lists are paginated the same way, with `from`/`to` on the indexes.
- **Statistics** are kept per game month (04:00 JST on the 1st, `cafeMonthStart`) in `cafeStatsMonth`, and each month's totals in the account's one `cafeStatsSummary` record, which the account list reads. Every mutation that writes a visit, invite or placement schedules `rebuildMonth` for the months it touched: a placement touches the recorded months from `placedOn` to `removedOn`. A rebuild recomputes the month from its records rather than adjusting counts, so a missed or failed rebuild is fixed by the next one. Statistics lag a save by a moment.
- **Month records are packed** (ids in one array, counts in a flat one) because "All time" reads every month, and per-student field names made up most of their size. `getStatistics` merges the months into one record per student before sending them (about 60 KB for two years of steady logging), and the cafe filter and dual-form merge run on that in `finalizeCafeStatistics`. The preset periods and the API's are whole months. The page's custom range is in game days (04:00 JST, whatever the browser's time zone, so that a picked month matches the stored one): `getPeriodMonths` counts the first and last month from their records when the range only covers a part of them.
- **Placements store their students** (`studentIds`, from the game data with dual forms merged), since Convex can't read the game data when it rebuilds a month. The page and the API service fill them in.
- **Deleting an account** deletes its records in scheduled batches (`deleteAccountRecords`); one mutation can't delete years of visits.

## Editing a cycle

The slots are filled in by keyboard: type on a slot to search, Enter to pick, Tab to the next one, Delete or Backspace to clear. A disabled button loses focus, so nothing may disable the slots while a save is running. `useCycleMutations` shows every change right away instead. A record that's still being saved has a made-up id, so the page clears records by cafe and cycle (`clearVisit`, `clearInvite`) and only the API deletes by id.

## Statistics

`buildCafeMonth`, `combineCafeMonths` and `finalizeCafeStatistics` (`src/lib/cafe-visits/statistics.ts`) are pure functions shared by Convex, the statistics page and the API/MCP service. Adding up months gives exactly what one pass over the whole history gives, which was checked on two years of generated data.

- **Tracked cycles** count the cycles with visitors in either cafe (or in the filtered cafe), the same on the account list and the statistics page.
- **Rates.** A rate is the share of tracked cycles the student visited in, and `visitsPerDay` twice that. With both cafes counted, a cycle still counts once: a student can only be in one cafe at a time, so dividing by both cafes' cycles would halve every rate. A cycle nobody recorded counts toward nothing. Only the furniture buckets count each cafe's cycles separately.
- **Pinned students** (`pinnedStudentIds` on the account, up to 12) are outlined in the history and listed first in the statistics.
- **Trend** (`trend.ts`, `getStudentMonths`). Visits per day of the pinned students, or of the top five, by month. With a single month recorded or picked, or a custom range of up to 31 days, it's drawn by day instead, as the average since the month's or the range's start, from the visits in it. It draws at most 8 lines, as many as there are colors that can be told apart.
- **Interactive furniture.** For each student who has furniture placed, every tracked cafe cycle is put in a bucket by how many copies of that student's furniture were in that cafe at the cycle's start. The bucket's rate is then compared with the zero-copies bucket. Months only store the buckets with copies, and `finalizeCafeStatistics` works out the zero-copies one from the totals: storing it would make every month depend on whether the student has furniture in any other month. So a student is only compared over periods they had furniture out in. The game doesn't publish the odds, so this comparison is the only furniture view the tracker gives. Each rate is drawn with its likely range (`likelyRateRange`), and rows under 30 cycles are faded, because a few lucky cycles can make fewer copies look better than more. All rows share one scale, which leaves the faded rows' ranges out and cuts them off at its end.
- **Dual-form students count as one.** Both modes (Hoshino (Armed)'s CH0258_01/_02, CH0355_01/_02) are listed on their furniture, but the cafe treats them as one student. `getStudentModeAliases` maps the other modes to the first (by dev name): the pickers only offer the first, the furniture page lists the first only (`useCafeFurniture`), the scanner and the API's save endpoints convert to it, and the statistics merge any other mode that's still saved.
