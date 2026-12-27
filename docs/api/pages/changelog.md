---

title: Changelog
description: Changes to the API and the MCP server, newest first.
icon: history
---

Everything here is part of version 1. Changes that may need a change in your code are marked with **Heads up**. See [Versioning](./index.md#versioning) for what can change within a version.

## December 27, 2026

- **Game accounts:** the new endpoints under `/api/v1/me/game-accounts` manage the [accounts you play on](./models/game-accounts.md), which your rosters, recruitment and cafe accounts, PVP logs and gift inventories can now belong to. The MCP server has matching `..._game_account` tools. They're listed in the order you set on the site.
- **`gameAccountId`:** send it when creating any of those instead of their own name and server, or in an update to move them to a game account. Creating them without one works as before.
- **Heads up:** while something is in a game account, changing its own `name`, `gameServer`, `friendCode` or `studentRepId` is a `409`. Change the game account instead. PVP logs still have names of their own.
- **Mindscape Bloom:** `GET /api/v1/students/:id/engrave` (`get_student_engrave`) returns a student's [upgrade steps](./models/students.md#studentengrave), with their stat bonuses, credits and materials. In the API it goes by the game files' name for it, Engrave.
- **Heads up:** the EX [skills](./models/students.md#skill) of four students (Haruna, Shiroko, Misaki and Chise) get a sixth level, so their `maxLevel` becomes `6`. It takes the last step of Mindscape Bloom, so level 5 is still the highest for everyone who hasn't done that. In English, its text is in Japanese for now, and the new `fallbackLevels` lists such levels.
- **Representative student:** sending `null` as the `studentRepId` of a [roster](./models/rosters.md#roster) removes it.
- **Fixed:** updating only some fields of a [roster](./models/rosters.md#roster) keeps the others as they were.

## December 25, 2026

- **Heads up:** the MCP server only accepts sign-ins made for it, so your assistant may ask you to [connect again](./mcp.md#sign-in) once.

## December 22, 2026

- **New docs:** every [object](./models/students.md) and [enum](./enums.md) is now described, along with the [conventions](./conventions.md) they follow and what each [MCP tool](./mcp.md#tools) returns.
- **Fixed:** the first `PATCH /api/v1/me/preferences` on an account returns the [preferences](./models/account.md#preferences). It used to return only an id.

## December 21, 2026

- **Cafe visit tracker:** the new endpoints under `/api/v1/me/cafe/accounts` record who visits your cafes, who you invited and the furniture you placed, and work out [statistics](./models/cafe-visits.md#cafestatistics) from them. The MCP server has matching `..._cafe_...` tools.
- **Interactive furniture:** `GET /api/v1/furniture` (`list_interactive_furniture`) lists the [furniture](./models/gifts.md#interactivefurniture) that students interact with.

## December 19, 2026

- **PVP logs:** the docs and tool descriptions now call the PVP tracker's seasons logs, since you can have several in the same game season. Paths, fields and tool names are the same as before (`/api/v1/me/pvp/seasons`, `seasonId`, `list_pvp_seasons`).

## December 17, 2026

- **Wrapped notes:** [timelines](./models/timelines.md#timeline) have `wrapNotes`, which keeps long notes from pushing the next cards away. The [preferences](./models/account.md#timeline-preferences) have a default for it, `defaultWrapNotes`.
- **Heads up:** recording or updating a PVP match with the id of a student that doesn't exist is now a `400`.

## December 14, 2026

- **Any special:** in `POST /api/v1/pvp/stats/search` (`search_pvp_stats`), a special [slot](./models/pvp-statistics.md#searchslot) can be `{ "any": true }` to match any student, or none.
- **Corrected docs:** an empty slot (`{}`) in that search only matches a slot that's empty, as it always has. The docs used to say that it matches anyone.

## December 10, 2026

- **PVP statistics** are rebuilt every 12 hours instead of every 6.

## December 9, 2026

- **Search by skill effect:** the `skillEffects` filter of `GET /api/v1/students` (`search_students`) finds students by the buffs, debuffs, crowd control, healing and damage on their skills. `GET /api/v1/skill-effects` (`list_skill_effects`) lists the [effects](./models/students.md#skilleffect) it takes.
- **Story search:** the new `search_story` [MCP tool](./mcp.md#story) searches the story scripts. It has no endpoint.

## November 28, 2026

- **Skill card art:** EX [skills](./models/students.md#skill) with card art of their own have a `cardVariantId`, to use as the `variantId` of a timeline item.

## November 24, 2026

- **Calculators:** `GET /api/v1/calculators/raid-score` (`calculate_raid_score`) works out raid scores and clear times, and `GET /api/v1/calculators/student-exp` (`calculate_student_exp`) how many students your Activity Reports can raise.
- **Bond progress:** [gift targets](./models/gift-planner.md#gifttarget) have a `progress`, with the student's rank now, after the planned gifts, and what's missing for the target. The list of gift inventories has a [summary](./models/gift-planner.md#gifttargetsummary) of their targets.
- **Bond EXP by rank:** gift targets accept `currentRank` and `currentRankExp` instead of `currentExp`, and updates accept `addExp`.
- **Bond ranks:** `GET /api/v1/bond-ranks` (`list_bond_ranks`) lists the EXP that each [rank](./models/gifts.md#bondrank) needs.

## November 21, 2026

- **Missions:** `GET /api/v1/missions` (`list_missions`) lists the campaign missions and can find where an item drops. `GET /api/v1/missions/:label` (`get_mission`) gets a [mission](./models/missions.md#mission) with its enemies, map picture and the fastest routes.

## November 20, 2026

- **Relationship stories:** `GET /api/v1/students/:id` (`get_student`) has the student's [`bondStories`](./models/students.md#bondstory).
- **Free pulls:** [recruitment sessions](./models/recruitment.md#recruitmentsession) have `freePulls`, and so do the statistics.

## November 15, 2026

- **Story labels:** [story items](./models/roadmap.md#story-items) in the roadmap have a `label`, like `Act 2, Volume 2, Chapter 1, Part 1`. Their `name` is the chapter's title.
- **Heads up:** the `seasonNumber` of a PVP log can't be newer than the season its [game server](./enums.md#game-server) has reached.

## November 14, 2026

- **Archived accounts:** [recruitment accounts](./models/recruitment.md#recruitmentaccount) can be archived with `archived`. Archived ones are listed last.

## November 11, 2026

- **PVP season 12** is supported.

## November 7, 2026

- **Heads up:** recruitment accounts don't accept `CN` as their `gameServer` anymore.

## November 6, 2026

- **Preferences as defaults:** creating a timeline, a formation or a PVP match uses your [preferences](./conventions.md#defaults-from-your-preferences) for the settings you leave out. `includeInStatistics` is optional when recording a match.
- **Colors:** `GET /api/v1/students` and the `defenseTypes` of raids accept attack and defense types by [color](./enums.md#attack-type).
- **Roadmap filters:** `GET /api/v1/roadmap` (`get_roadmap`) takes `categories`, `from` and `to`.

## November 5, 2026

- **Raid details:** timelines and timeline groups can have a [`raid`](./models/timelines.md#raidinfo), and groups return the details their timelines share as `inferredRaid`. `autoName` says whether the site names them after their content.
- **Highlighted cards:** student items on timelines have a `highlightColor`.

## November 4, 2026

- **Teams on timelines:** timelines can have a [`formation`](./models/timelines.md#timelineformation), and a `formationId` for the saved formation it's a copy of.

## November 2, 2026

- **MCP server:** a new version of the [MCP server](./mcp.md), with a tool for every endpoint and in-game names next to internal ones. You sign in with your account to use it.

## November 1, 2026

- **First version** of the API: game data, shared content, PVP statistics, and your own data with an [API key](./authentication.md).
