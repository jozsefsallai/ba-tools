---

title: PVP tracker
description: Your Tactical Challenge logs, matches, saved teams and opponents.
icon: swords
order: 11
---

Everything here belongs to a log. Paths and fields call a log a **season** (`seasons`, `seasonId`) for historical reasons, but you can have several logs in one game season, such as one per account.

## PvpLog

Returned by the `/api/v1/me/pvp/seasons` endpoints and the `..._pvp_season` tools.

| Field            | Type                                   | Description                                                                                            |
| ---------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `id`             | string                                 | **Read-only.** The `seasonId` of everything in the log                                                 |
| `createdAt`      | ISO date                               | **Read-only**                                                                                          |
| `gameAccountId?` | string                                 | The [game account](./game-accounts.md) it belongs to. In an update, `null` takes it out of its account |
| `name`           | string                                 | Can't be empty                                                                                         |
| `gameServer`     | [Game server](../enums.md#game-server) |                                                                                                        |
| `seasonNumber?`  | [PVP season](../enums.md#pvp-season)   | The game's season. It has to have started on `gameServer`. Can be missing from old logs                |
| `archived?`      | boolean                                | Whether the log is archived. Can only be sent when updating                                            |
| `sortOrder?`     | number                                 | **Read-only.** Position in your list, lowest first                                                     |

**To create one**, send `name`, `seasonNumber` and a `gameAccountId`. The server comes from the game account, which can have any number of logs. Without a game account, `gameServer` is required.

While it's in a game account, its `gameServer` can only be changed [there](./game-accounts.md#gameaccount). Sending a different one is a `409`.

## PvpMatch

Returned by the `.../matches` endpoints and the `..._pvp_match` tools.

| Field                   | Type                                     | Description                                                                                                                                             |
| ----------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                    | string                                   | **Read-only**                                                                                                                                           |
| `createdAt`             | ISO date                                 | **Read-only.** When it was recorded                                                                                                                     |
| `seasonId`              | string                                   | **Read-only.** The [log](#pvplog)                                                                                                                       |
| `date`                  | Unix ms                                  | When it was played                                                                                                                                      |
| `matchType`             | [Match type](../enums.md#match-type)     | `attack` if you attacked, `defense` if your defense was attacked                                                                                        |
| `result`                | [Match result](../enums.md#match-result) | From your side                                                                                                                                          |
| `ownTeam`               | array of [`PvpSlot`](#pvpslot)           | Your team                                                                                                                                               |
| `opponentTeam`          | array of [`PvpSlot`](#pvpslot)           | The opponent's team                                                                                                                                     |
| `ownRank?`              | number                                   | Your rank at the time                                                                                                                                   |
| `opponentRank?`         | number                                   | The opponent's rank at the time                                                                                                                         |
| `opponentName?`         | string                                   | The opponent's player name                                                                                                                              |
| `opponentStudentRepId?` | string                                   | Id of the opponent's representative student                                                                                                             |
| `enemyPresetId?`        | string                                   | The [opponent](#pvpopponent) it's filed under                                                                                                           |
| `videoUrl?`             | string                                   | Link to a recording, starting with `http` or `https`                                                                                                    |
| `includeInStatistics?`  | boolean                                  | Whether it counts in the [PVP statistics](./pvp-statistics.md), anonymously. Changes can take up to 12 hours to show there. Defaults to your preference |
| `ownTeamKey?`           | string                                   | **Read-only.** The same for every match with the same team                                                                                              |
| `opponentTeamKey?`      | string                                   | **Read-only.** The same for every match against the same team                                                                                           |

**To create one**, send `date`, `matchType`, `result`, `ownTeam` and `opponentTeam`. Creating also takes one field that isn't returned:

| Field                    | Type    | Description                                                                                                                                          |
| ------------------------ | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `autoCreateEnemyPreset?` | boolean | Files the match under the opponent named `opponentName`, creating them if needed. Needs `opponentName`, and is ignored when you send `enemyPresetId` |

The teams of a match have exactly six slots, with at least one striker and no student twice. Ids of students that don't exist are rejected.

## PvpSlot

Teams are six slots in order: four strikers, then two specials. An empty slot is `{}`.

| Field        | Type                                                         | Description                                                                                       |
| ------------ | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `studentId?` | string                                                       | Leave it out for an empty slot                                                                    |
| `level?`     | number                                                       | Student level, up to 90                                                                           |
| `starLevel?` | [Star level](../enums.md#star-level)                         |                                                                                                   |
| `ueLevel?`   | [Unique Equipment level](../enums.md#unique-equipment-level) |                                                                                                   |
| `damage?`    | number                                                       | Damage the student dealt in the battle. Only on matches: saved teams accept it, but don't keep it |

## PvpTeamPreset

One of your saved teams. Returned by the `.../formation-presets` endpoints and the `..._pvp_formation_preset` tools.

| Field        | Type                                 | Description                                                              |
| ------------ | ------------------------------------ | ------------------------------------------------------------------------ |
| `id`         | string                               | **Read-only**                                                            |
| `createdAt`  | ISO date                             | **Read-only**                                                            |
| `seasonId`   | string                               | **Read-only.** The [log](#pvplog)                                        |
| `name`       | string                               |                                                                          |
| `matchType?` | [Match type](../enums.md#match-type) | What the team is for. Can be missing from old presets                    |
| `team`       | array of [`PvpSlot`](#pvpslot)       |                                                                          |
| `usedByMe`   | boolean                              | Whether you play it yourself. `false` for a team you keep as a reference |
| `teamKey?`   | string                               | **Read-only.** Matches the `ownTeamKey` of matches with this team        |

**To create one**, send `name`, `matchType`, `team` and `usedByMe`.

## PvpOpponent

An opponent you keep track of. Returned by the `.../enemy-presets` endpoints and the `..._pvp_enemy_preset` tools.

| Field                   | Type                           | Description                                                   |
| ----------------------- | ------------------------------ | ------------------------------------------------------------- |
| `id`                    | string                         | **Read-only.** The `enemyPresetId` of their matches and teams |
| `createdAt`             | ISO date                       | **Read-only**                                                 |
| `seasonId`              | string                         | **Read-only.** The [log](#pvplog)                             |
| `name`                  | string                         | The name you track them under                                 |
| `opponentName?`         | string                         | Their player name                                             |
| `opponentStudentRepId?` | string                         | Id of their representative student                            |
| `lastRecordedAt?`       | Unix ms                        | **Read-only.** When you last recorded a match against them    |
| `latestTeam?`           | array of [`PvpSlot`](#pvpslot) | **Read-only.** The team they were last seen with              |

**To create one**, only `name` is required. Deleting an opponent keeps their matches, no longer filed under anyone, but deletes the enemy teams you saved for them.

## OpponentTeam

A team an opponent was seen with. Returned as a list by `GET .../enemy-presets/:presetId/teams` (`list_pvp_enemy_preset_teams`), the most recent first. Matches and saved enemy teams with the same students in the same slots are combined into one.

| Field                     | Type                                 | Description                                                                |
| ------------------------- | ------------------------------------ | -------------------------------------------------------------------------- |
| `team`                    | array of [`PvpSlot`](#pvpslot)       | As it was last seen                                                        |
| `teamKey`                 | string                               | Matches the `opponentTeamKey` of matches                                   |
| `roles`                   | [Match type](../enums.md#match-type) | What the **opponent** used it for: a team you attacked is a `defense` team |
| `updatedAt`               | Unix ms                              | The date of the last match with it, or when the enemy team was saved       |
| `encounterCounts.attack`  | number                               | Your matches where they attacked with it                                   |
| `encounterCounts.defense` | number                               | Your matches where they defended with it                                   |
| `encounterCounts.total`   | number                               | Both together                                                              |
| `manualTeamId?`           | string                               | The [enemy team](#pvpenemyteam) you saved, if there is one                 |

## PvpEnemyTeam

An opponent's team that you saved outside of a match. Returned by the `.../enemy-teams` endpoints and the `..._pvp_enemy_team` tools.

| Field            | Type                                 | Description                                                               |
| ---------------- | ------------------------------------ | ------------------------------------------------------------------------- |
| `id`             | string                               | **Read-only**                                                             |
| `createdAt`      | ISO date                             | **Read-only**                                                             |
| `seasonId`       | string                               | **Read-only.** The [log](#pvplog)                                         |
| `enemyPresetId?` | string                               | The [opponent](#pvpopponent) it belongs to. Can only be set when creating |
| `matchType`      | [Match type](../enums.md#match-type) | What the **opponent** uses it for                                         |
| `team`           | array of [`PvpSlot`](#pvpslot)       | At least one student                                                      |
| `teamKey?`       | string                               | **Read-only**                                                             |
| `updatedAt`      | Unix ms                              | **Read-only.** When it was last changed                                   |

**To create one**, send `matchType` and `team`. An opponent has each team only once:

- Saving a team they already have updates that one. If the two have a different `matchType`, it becomes `both`.
- Changing a team into one they already have merges the two. The response is the team that's left, which has a **different** `id` than the one you updated.
