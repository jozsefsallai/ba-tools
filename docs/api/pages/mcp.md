---

title: MCP server
description: Use the API from Claude, ChatGPT, Cursor and other AI assistants, with every tool and what it returns.
icon: bot
---

The same data is available to AI assistants through a [Model Context Protocol](https://modelcontextprotocol.io) server:

```text
https://ba.joexyz.online/mcp
```

Add it as a remote (streamable HTTP) MCP server or custom connector in your assistant. For example, in Claude Code:

```bash
claude mcp add --transport http ba-tools https://ba.joexyz.online/mcp
```

## Sign in

The MCP server always acts on your account, so you sign in when you connect. Your assistant opens a Joe's Blue Archive Tools sign-in page and keeps the access token it receives. You never paste an API key into the assistant. API keys don't work here; they're only for the HTTP API.

If your assistant stops being able to connect, remove the server from it and add it again to get a new sign-in.

## Inputs

Tools take the same input as their endpoint, with path, query and body fields together in one object:

- Path ids are named after what they identify, such as `formationId` or `inventoryId`. Each tool's schema has their names.
- Lists that are comma-separated in a query string, like `categories` and `clearTimes`, are arrays here. `skillEffects` is the exception: it's the same string.

Every field has a description in the tool's schema, which assistants read by themselves. The [conventions](./conventions.md) hold for tools as well, such as how updates work and which preferences fill in what's left out.

## Results

A result is a single text block with JSON in it. It has the same objects as the API's `data`, without the `data` around them:

| Tool                                                    | Result                                                                                                                           |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Most tools                                              | The object, or an array of them                                                                                                  |
| Tools that return a [page](./conventions.md#pagination) | `{ "data": [...], "pagination": { "hasMore", "nextCursor" } }`, like the API. Send `nextCursor` as `cursor` to get the next page |
| Delete tools                                            | The text `Done.`                                                                                                                 |
| `search_story`                                          | Plain text                                                                                                                       |

### Labels

The API uses the game's internal names for many values, like `Unarmed` for Special armor. Tools add the in-game name next to them, so assistants use the words that players know:

```json
{
  "defenseType": "Unarmed",
  "defenseTypeLabel": "Special"
}
```

These are only in tool results, not in the HTTP API. For fields with a list, the label is a list too. A label is left out when it would be the same as the value.

| Added field                                                                     | Next to                                                                                       |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `schoolLabel`, `clubLabel`                                                      | `school`, `club`                                                                              |
| `attackTypeLabel`, `defenseTypeLabel`, `defenseTypesLabel`                      | `attackType`, `defenseType`, `defenseTypes`                                                   |
| `combatClassLabel`, `combatRoleLabel`, `combatPositionLabel`, `weaponTypeLabel` | `combatClass`, `combatRole`, `combatPosition`, `weaponType`                                   |
| `terrainLabel`, `terrainsLabel`                                                 | `terrain`, `terrains`                                                                         |
| `stageLabel`, `statLabel`                                                       | `stage` and `stat` of [Mindscape Bloom](./models/students.md#studentengrave)                  |
| `streetBattleGrade`, `outdoorBattleGrade`, `indoorBattleGrade`                  | A student's [terrain adaptations](./enums.md#terrain-adaptation): the grade, from `D` to `SS` |
| `typeLabel`, `bossLabel`                                                        | `type` and `boss` of the [raid](./models/timelines.md#raidinfo) on timelines and groups       |
| `name`                                                                          | `id` of the [gifts](./models/gift-planner.md#giftcount) in inventories and targets            |

The [enums](./enums.md) page lists all values with their in-game names.

## Errors

A failed call has `isError` set, and a text with one of the API's [error codes](./errors.md) and what went wrong. If there are details, they follow as JSON:

```text
NOT_FOUND: Formation not found.
```

Input that doesn't fit a tool's schema is rejected before the tool runs, with a message that names the field.

## Permissions

Tools say what they do through MCP annotations, so your assistant can ask you first:

| Tools                           | Annotations                               |
| ------------------------------- | ----------------------------------------- |
| Get, list, search and calculate | Read-only                                 |
| Create                          | Writes, but doesn't change anything saved |
| Update and save                 | Destructive, since they replace values    |
| Delete                          | Destructive                               |

Tool calls count towards the per-user [usage limits](./index.md#usage-limits).

## Tools

There's one tool for every endpoint, plus `search_story`.

### Story

| Tool           | Input                                                               | Returns                                                               |
| -------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `search_story` | `queries`: 1 to 3 short searches, like `Hoshino Yume Abydos desert` | Summaries and dialogue from the released story scripts, as plain text |

This is what Plana AI answers story questions from. It has no endpoint.

### Game data

| Tool                         | Endpoint                    | Returns                                                                  |
| ---------------------------- | --------------------------- | ------------------------------------------------------------------------ |
| `search_students`            | `GET /students`             | List of [`StudentSummary`](./models/students.md#studentsummary)          |
| `get_student`                | `GET /students/:id`         | [`Student`](./models/students.md#student)                                |
| `get_student_skills`         | `GET /students/:id/skills`  | [`StudentSkills`](./models/students.md#studentskills)                    |
| `get_student_engrave`        | `GET /students/:id/engrave` | [`StudentEngrave`](./models/students.md#studentengrave)                  |
| `search_gifts`               | `GET /gifts`                | List of [`Gift`](./models/gifts.md#gift)                                 |
| `get_gift`                   | `GET /gifts/:id`            | [`Gift`](./models/gifts.md#gift)                                         |
| `list_skill_effects`         | `GET /skill-effects`        | List of [`SkillEffect`](./models/students.md#skilleffect)                |
| `list_bond_ranks`            | `GET /bond-ranks`           | List of [`BondRank`](./models/gifts.md#bondrank)                         |
| `list_banners`               | `GET /banners`              | List of [`Banner`](./models/roadmap.md#banner)                           |
| `get_roadmap`                | `GET /roadmap`              | List of [`RoadmapItem`](./models/roadmap.md#roadmapitem)                 |
| `list_missions`              | `GET /missions`             | List of [`MissionSummary`](./models/missions.md#missionsummary)          |
| `get_mission`                | `GET /missions/:label`      | [`Mission`](./models/missions.md#mission)                                |
| `list_interactive_furniture` | `GET /furniture`            | List of [`InteractiveFurniture`](./models/gifts.md#interactivefurniture) |

### Calculators

| Tool                    | Endpoint                       | Returns                                            |
| ----------------------- | ------------------------------ | -------------------------------------------------- |
| `calculate_raid_score`  | `GET /calculators/raid-score`  | [`RaidScore`](./models/calculators.md#raidscore)   |
| `calculate_student_exp` | `GET /calculators/student-exp` | [`StudentExp`](./models/calculators.md#studentexp) |

### Shared content

| Tool                        | Endpoint                               | Returns                                                |
| --------------------------- | -------------------------------------- | ------------------------------------------------------ |
| `get_public_timeline`       | `GET /timelines/:id`                   | [`Timeline`](./models/timelines.md#timeline)           |
| `get_public_timeline_group` | `GET /timeline-groups/:id`             | [`TimelineGroup`](./models/timelines.md#timelinegroup) |
| `get_public_roster`         | `GET /rosters/:gameServer/:friendCode` | [`Roster`](./models/rosters.md#roster)                 |

### PVP statistics

| Tool                    | Endpoint                 | Returns                                                           |
| ----------------------- | ------------------------ | ----------------------------------------------------------------- |
| `get_pvp_stats_status`  | `GET /pvp/stats/status`  | [`PvpStatsStatus`](./models/pvp-statistics.md#pvpstatsstatus)     |
| `get_pvp_stats_summary` | `GET /pvp/stats/summary` | [`PvpSeasonSummary`](./models/pvp-statistics.md#pvpseasonsummary) |
| `list_pvp_teams`        | `GET /pvp/stats/teams`   | Page of [`RankedTeam`](./models/pvp-statistics.md#rankedteam)     |
| `search_pvp_stats`      | `POST /pvp/stats/search` | Page of [`Counter`](./models/pvp-statistics.md#counter)           |

### Profile & preferences

| Tool                 | Endpoint                | Returns                                          |
| -------------------- | ----------------------- | ------------------------------------------------ |
| `get_me`             | `GET /me`               | [`User`](./models/account.md#user)               |
| `get_preferences`    | `GET /me/preferences`   | [`Preferences`](./models/account.md#preferences) |
| `update_preferences` | `PATCH /me/preferences` | [`Preferences`](./models/account.md#preferences) |

### Game accounts

| Tool                  | Endpoint                       | Returns                                                        |
| --------------------- | ------------------------------ | -------------------------------------------------------------- |
| `list_game_accounts`  | `GET /me/game-accounts`        | List of [`GameAccount`](./models/game-accounts.md#gameaccount) |
| `create_game_account` | `POST /me/game-accounts`       | [`GameAccount`](./models/game-accounts.md#gameaccount)         |
| `get_game_account`    | `GET /me/game-accounts/:id`    | [`GameAccount`](./models/game-accounts.md#gameaccount)         |
| `update_game_account` | `PATCH /me/game-accounts/:id`  | [`GameAccount`](./models/game-accounts.md#gameaccount)         |
| `delete_game_account` | `DELETE /me/game-accounts/:id` | `Done.`                                                        |

### Formations

| Tool               | Endpoint                    | Returns                                                 |
| ------------------ | --------------------------- | ------------------------------------------------------- |
| `list_formations`  | `GET /me/formations`        | Page of [`Formation`](./models/formations.md#formation) |
| `create_formation` | `POST /me/formations`       | [`Formation`](./models/formations.md#formation)         |
| `get_formation`    | `GET /me/formations/:id`    | [`Formation`](./models/formations.md#formation)         |
| `update_formation` | `PATCH /me/formations/:id`  | [`Formation`](./models/formations.md#formation)         |
| `delete_formation` | `DELETE /me/formations/:id` | `Done.`                                                 |

### Timelines

| Tool              | Endpoint                   | Returns                                              |
| ----------------- | -------------------------- | ---------------------------------------------------- |
| `list_timelines`  | `GET /me/timelines`        | Page of [`Timeline`](./models/timelines.md#timeline) |
| `create_timeline` | `POST /me/timelines`       | [`Timeline`](./models/timelines.md#timeline)         |
| `get_timeline`    | `GET /me/timelines/:id`    | [`Timeline`](./models/timelines.md#timeline)         |
| `update_timeline` | `PATCH /me/timelines/:id`  | [`Timeline`](./models/timelines.md#timeline)         |
| `delete_timeline` | `DELETE /me/timelines/:id` | `Done.`                                              |

### Timeline groups

| Tool                    | Endpoint                         | Returns                                                        |
| ----------------------- | -------------------------------- | -------------------------------------------------------------- |
| `list_timeline_groups`  | `GET /me/timeline-groups`        | Page of [`TimelineGroup`](./models/timelines.md#timelinegroup) |
| `create_timeline_group` | `POST /me/timeline-groups`       | [`TimelineGroup`](./models/timelines.md#timelinegroup)         |
| `get_timeline_group`    | `GET /me/timeline-groups/:id`    | [`TimelineGroup`](./models/timelines.md#timelinegroup)         |
| `update_timeline_group` | `PATCH /me/timeline-groups/:id`  | [`TimelineGroup`](./models/timelines.md#timelinegroup)         |
| `delete_timeline_group` | `DELETE /me/timeline-groups/:id` | `Done.`                                                        |

### Rosters

| Tool            | Endpoint                 | Returns                                        |
| --------------- | ------------------------ | ---------------------------------------------- |
| `list_rosters`  | `GET /me/rosters`        | List of [`Roster`](./models/rosters.md#roster) |
| `create_roster` | `POST /me/rosters`       | [`Roster`](./models/rosters.md#roster)         |
| `get_roster`    | `GET /me/rosters/:id`    | [`Roster`](./models/rosters.md#roster)         |
| `update_roster` | `PATCH /me/rosters/:id`  | [`Roster`](./models/rosters.md#roster)         |
| `delete_roster` | `DELETE /me/rosters/:id` | `Done.`                                        |

### Gift planner

| Tool                    | Endpoint                                            | Returns                                                           |
| ----------------------- | --------------------------------------------------- | ----------------------------------------------------------------- |
| `list_gift_inventories` | `GET /me/gift-inventories`                          | List of [`GiftInventory`](./models/gift-planner.md#giftinventory) |
| `create_gift_inventory` | `POST /me/gift-inventories`                         | [`GiftInventory`](./models/gift-planner.md#giftinventory)         |
| `get_gift_inventory`    | `GET /me/gift-inventories/:id`                      | [`GiftInventory`](./models/gift-planner.md#giftinventory)         |
| `update_gift_inventory` | `PATCH /me/gift-inventories/:id`                    | [`GiftInventory`](./models/gift-planner.md#giftinventory)         |
| `delete_gift_inventory` | `DELETE /me/gift-inventories/:id`                   | `Done.`                                                           |
| `create_gift_target`    | `POST /me/gift-inventories/:id/targets`             | [`GiftTarget`](./models/gift-planner.md#gifttarget)               |
| `get_gift_target`       | `GET /me/gift-inventories/:id/targets/:targetId`    | [`GiftTarget`](./models/gift-planner.md#gifttarget)               |
| `update_gift_target`    | `PATCH /me/gift-inventories/:id/targets/:targetId`  | [`GiftTarget`](./models/gift-planner.md#gifttarget)               |
| `delete_gift_target`    | `DELETE /me/gift-inventories/:id/targets/:targetId` | `Done.`                                                           |

### PVP tracker

| Tool                          | Endpoint                                                       | Returns                                                          |
| ----------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------- |
| `list_pvp_seasons`            | `GET /me/pvp/seasons`                                          | List of [`PvpLog`](./models/pvp-tracker.md#pvplog)               |
| `create_pvp_season`           | `POST /me/pvp/seasons`                                         | [`PvpLog`](./models/pvp-tracker.md#pvplog)                       |
| `get_pvp_season`              | `GET /me/pvp/seasons/:seasonId`                                | [`PvpLog`](./models/pvp-tracker.md#pvplog)                       |
| `update_pvp_season`           | `PATCH /me/pvp/seasons/:seasonId`                              | [`PvpLog`](./models/pvp-tracker.md#pvplog)                       |
| `delete_pvp_season`           | `DELETE /me/pvp/seasons/:seasonId`                             | `Done.`                                                          |
| `list_pvp_matches`            | `GET /me/pvp/seasons/:seasonId/matches`                        | List of [`PvpMatch`](./models/pvp-tracker.md#pvpmatch)           |
| `create_pvp_match`            | `POST /me/pvp/seasons/:seasonId/matches`                       | [`PvpMatch`](./models/pvp-tracker.md#pvpmatch)                   |
| `get_pvp_match`               | `GET /me/pvp/seasons/:seasonId/matches/:matchId`               | [`PvpMatch`](./models/pvp-tracker.md#pvpmatch)                   |
| `update_pvp_match`            | `PATCH /me/pvp/seasons/:seasonId/matches/:matchId`             | [`PvpMatch`](./models/pvp-tracker.md#pvpmatch)                   |
| `delete_pvp_match`            | `DELETE /me/pvp/seasons/:seasonId/matches/:matchId`            | `Done.`                                                          |
| `list_pvp_formation_presets`  | `GET /me/pvp/seasons/:seasonId/formation-presets`              | List of [`PvpTeamPreset`](./models/pvp-tracker.md#pvpteampreset) |
| `create_pvp_formation_preset` | `POST /me/pvp/seasons/:seasonId/formation-presets`             | [`PvpTeamPreset`](./models/pvp-tracker.md#pvpteampreset)         |
| `get_pvp_formation_preset`    | `GET /me/pvp/seasons/:seasonId/formation-presets/:presetId`    | [`PvpTeamPreset`](./models/pvp-tracker.md#pvpteampreset)         |
| `update_pvp_formation_preset` | `PATCH /me/pvp/seasons/:seasonId/formation-presets/:presetId`  | [`PvpTeamPreset`](./models/pvp-tracker.md#pvpteampreset)         |
| `delete_pvp_formation_preset` | `DELETE /me/pvp/seasons/:seasonId/formation-presets/:presetId` | `Done.`                                                          |
| `list_pvp_enemy_presets`      | `GET /me/pvp/seasons/:seasonId/enemy-presets`                  | Page of [`PvpOpponent`](./models/pvp-tracker.md#pvpopponent)     |
| `create_pvp_enemy_preset`     | `POST /me/pvp/seasons/:seasonId/enemy-presets`                 | [`PvpOpponent`](./models/pvp-tracker.md#pvpopponent)             |
| `get_pvp_enemy_preset`        | `GET /me/pvp/seasons/:seasonId/enemy-presets/:presetId`        | [`PvpOpponent`](./models/pvp-tracker.md#pvpopponent)             |
| `update_pvp_enemy_preset`     | `PATCH /me/pvp/seasons/:seasonId/enemy-presets/:presetId`      | [`PvpOpponent`](./models/pvp-tracker.md#pvpopponent)             |
| `delete_pvp_enemy_preset`     | `DELETE /me/pvp/seasons/:seasonId/enemy-presets/:presetId`     | `Done.`                                                          |
| `list_pvp_enemy_preset_teams` | `GET /me/pvp/seasons/:seasonId/enemy-presets/:presetId/teams`  | List of [`OpponentTeam`](./models/pvp-tracker.md#opponentteam)   |
| `create_pvp_enemy_team`       | `POST /me/pvp/seasons/:seasonId/enemy-teams`                   | [`PvpEnemyTeam`](./models/pvp-tracker.md#pvpenemyteam)           |
| `get_pvp_enemy_team`          | `GET /me/pvp/seasons/:seasonId/enemy-teams/:teamId`            | [`PvpEnemyTeam`](./models/pvp-tracker.md#pvpenemyteam)           |
| `update_pvp_enemy_team`       | `PATCH /me/pvp/seasons/:seasonId/enemy-teams/:teamId`          | [`PvpEnemyTeam`](./models/pvp-tracker.md#pvpenemyteam)           |
| `delete_pvp_enemy_team`       | `DELETE /me/pvp/seasons/:seasonId/enemy-teams/:teamId`         | `Done.`                                                          |

### Recruitment tracker

| Tool                         | Endpoint                                                         | Returns                                                                    |
| ---------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `list_recruitment_accounts`  | `GET /me/recruitment/accounts`                                   | List of [`RecruitmentAccount`](./models/recruitment.md#recruitmentaccount) |
| `create_recruitment_account` | `POST /me/recruitment/accounts`                                  | [`RecruitmentAccount`](./models/recruitment.md#recruitmentaccount)         |
| `get_recruitment_account`    | `GET /me/recruitment/accounts/:accountId`                        | [`RecruitmentAccount`](./models/recruitment.md#recruitmentaccount)         |
| `update_recruitment_account` | `PATCH /me/recruitment/accounts/:accountId`                      | [`RecruitmentAccount`](./models/recruitment.md#recruitmentaccount)         |
| `delete_recruitment_account` | `DELETE /me/recruitment/accounts/:accountId`                     | `Done.`                                                                    |
| `list_recruitment_sessions`  | `GET /me/recruitment/accounts/:accountId/sessions`               | List of [`RecruitmentSession`](./models/recruitment.md#recruitmentsession) |
| `create_recruitment_session` | `POST /me/recruitment/accounts/:accountId/sessions`              | [`RecruitmentSession`](./models/recruitment.md#recruitmentsession)         |
| `get_recruitment_session`    | `GET /me/recruitment/accounts/:accountId/sessions/:sessionId`    | [`RecruitmentSession`](./models/recruitment.md#recruitmentsession)         |
| `update_recruitment_session` | `PATCH /me/recruitment/accounts/:accountId/sessions/:sessionId`  | [`RecruitmentSession`](./models/recruitment.md#recruitmentsession)         |
| `delete_recruitment_session` | `DELETE /me/recruitment/accounts/:accountId/sessions/:sessionId` | `Done.`                                                                    |

### Cafe visit tracker

| Tool                    | Endpoint                                                     | Returns                                                          |
| ----------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------- |
| `list_cafe_accounts`    | `GET /me/cafe/accounts`                                      | List of [`CafeAccount`](./models/cafe-visits.md#cafeaccount)     |
| `create_cafe_account`   | `POST /me/cafe/accounts`                                     | [`CafeAccount`](./models/cafe-visits.md#cafeaccount)             |
| `get_cafe_account`      | `GET /me/cafe/accounts/:accountId`                           | [`CafeAccount`](./models/cafe-visits.md#cafeaccount)             |
| `update_cafe_account`   | `PATCH /me/cafe/accounts/:accountId`                         | [`CafeAccount`](./models/cafe-visits.md#cafeaccount)             |
| `delete_cafe_account`   | `DELETE /me/cafe/accounts/:accountId`                        | `Done.`                                                          |
| `list_cafe_visits`      | `GET /me/cafe/accounts/:accountId/visits`                    | Page of [`CafeVisit`](./models/cafe-visits.md#cafevisit)         |
| `save_cafe_visits`      | `PUT /me/cafe/accounts/:accountId/visits`                    | List of [`CafeVisit`](./models/cafe-visits.md#cafevisit)         |
| `delete_cafe_visit`     | `DELETE /me/cafe/accounts/:accountId/visits/:visitId`        | `Done.`                                                          |
| `list_cafe_invites`     | `GET /me/cafe/accounts/:accountId/invites`                   | Page of [`CafeInvite`](./models/cafe-visits.md#cafeinvite)       |
| `save_cafe_invite`      | `PUT /me/cafe/accounts/:accountId/invites`                   | [`CafeInvite`](./models/cafe-visits.md#cafeinvite)               |
| `delete_cafe_invite`    | `DELETE /me/cafe/accounts/:accountId/invites/:inviteId`      | `Done.`                                                          |
| `list_cafe_furniture`   | `GET /me/cafe/accounts/:accountId/furniture`                 | List of [`CafeFurniture`](./models/cafe-visits.md#cafefurniture) |
| `create_cafe_furniture` | `POST /me/cafe/accounts/:accountId/furniture`                | [`CafeFurniture`](./models/cafe-visits.md#cafefurniture)         |
| `update_cafe_furniture` | `PATCH /me/cafe/accounts/:accountId/furniture/:placementId`  | [`CafeFurniture`](./models/cafe-visits.md#cafefurniture)         |
| `delete_cafe_furniture` | `DELETE /me/cafe/accounts/:accountId/furniture/:placementId` | `Done.`                                                          |
| `get_cafe_statistics`   | `GET /me/cafe/accounts/:accountId/statistics`                | [`CafeStatistics`](./models/cafe-visits.md#cafestatistics)       |
