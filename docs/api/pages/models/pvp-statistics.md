---

title: PVP statistics
description: Tactical Challenge win rates and counters, from the matches players recorded.
icon: chart-column
order: 10
---

These come from the matches that players chose to include in the statistics (`includeInStatistics`). Only the teams and results are used, anonymously.

All of them are rebuilt every 12 hours, except for the season summaries' counts and the counter search, which can be newer.

## PvpStatsStatus

Returned by `GET /api/v1/pvp/stats/status` (`get_pvp_stats_status`).

| Field             | Type            | Description                      |
| ----------------- | --------------- | -------------------------------- |
| `isUpdating`      | boolean         | Whether a rebuild is running now |
| `lastCompletedAt` | Unix ms or null | When the last rebuild finished   |
| `nextExpectedAt`  | Unix ms or null | When the next one is expected    |

## PvpSeasonSummary

Returned by `GET /api/v1/pvp/stats/summary` (`get_pvp_stats_summary`).

| Field          | Type                                 | Description                                             |
| -------------- | ------------------------------------ | ------------------------------------------------------- |
| `seasonNumber` | [PVP season](../enums.md#pvp-season) |                                                         |
| `totalMatches` | number                               | Matches in the statistics. `0` for a season without any |
| `clears`       | number                               | Matches that the attacker won                           |
| `id?`          | string                               | Only when a stored summary exists. You can ignore it    |
| `createdAt?`   | ISO date                             | Only when a stored summary exists. You can ignore it    |

For the most used and most successful teams, use the endpoint below.

## RankedTeam

Returned as a [page](../conventions.md#pagination) by `GET /api/v1/pvp/stats/teams` (`list_pvp_teams`).

| Field             | Type                                 | Description                                                                                                                            |
| ----------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `formationKey`    | string                               | Identifies the team: the same students in the same slots have the same key                                                             |
| `team`            | array of [`TeamMember`](#teammember) | Six slots in order: four strikers, then two specials                                                                                   |
| `wins`            | number                               | Battles the team won in the `role` you asked for                                                                                       |
| `losses`          | number                               |                                                                                                                                        |
| `total`           | number                               | Battles in all                                                                                                                         |
| `successRate`     | number                               | `wins / total`, from 0 to 1                                                                                                            |
| `confidenceScore` | number                               | The lowest win rate the team can be expected to have, given how many battles there are: the lower end of a 95% Wilson interval, 0 to 1 |
| `confidenceUpper` | number                               | The upper end of that interval                                                                                                         |

A team that won 3 of 3 battles has a higher `successRate` than one that won 90 of 100, but a lower `confidenceScore`. That makes `confidenceScore` the better one to rank by.

## Counter

An attack team and how it did against a defense team. Returned as a [page](../conventions.md#pagination) by `POST /api/v1/pvp/stats/search` (`search_pvp_stats`).

| Field             | Type                                 | Description                                                                      |
| ----------------- | ------------------------------------ | -------------------------------------------------------------------------------- |
| `matchupId`       | string                               | Identifies the pair of teams                                                     |
| `attackTeam`      | array of [`TeamMember`](#teammember) | Six slots in order                                                               |
| `defenseTeam`     | array of [`TeamMember`](#teammember) | Six slots in order. Can differ from the team you searched for, as with `similar` |
| `wins`            | number                               | Battles the **attack** team won                                                  |
| `losses`          | number                               | Battles it lost                                                                  |
| `total`           | number                               | Battles in all                                                                   |
| `successRate`     | number                               | `wins / total`, from 0 to 1                                                      |
| `confidenceScore` | number                               | The lower end of a 95% Wilson interval, as in [`RankedTeam`](#rankedteam)        |

## TeamMember

| Field        | Type   | Description                     |
| ------------ | ------ | ------------------------------- |
| `studentId?` | string | Missing when the slot was empty |

## CounterSearch

The body of `POST /api/v1/pvp/stats/search`, and the input of `search_pvp_stats`.

| Field                 | Type                                 | Description                                                                                                                                                                                                                         |
| --------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `season`              | [PVP season](../enums.md#pvp-season) | Required                                                                                                                                                                                                                            |
| `defenseTeam`         | array of [`SearchSlot`](#searchslot) | Required. The defense to beat: six slots in order, four strikers and then two specials. At least one striker slot has to be filled, and no student can be there twice                                                               |
| `matchMode?`          | string                               | `primary` (default) searches for the defense as given. `similar` finds defenses with other tanks, or other students of the same range. Those counters may not work as reliably, and it needs a student in at least one striker slot |
| `excludedStudentIds?` | array of strings                     | Leaves out attack teams with any of these students                                                                                                                                                                                  |
| `excludeDefenseTeam?` | array of [`SearchSlot`](#searchslot) | With `similar`: a defense to leave out of the results, usually the exact one you already searched for                                                                                                                               |

## SearchSlot

What to look for in one slot. `{}` means the slot has to be empty.

| Field        | Type                                     | Slots    | Description                        |
| ------------ | ---------------------------------------- | -------- | ---------------------------------- |
| `studentId?` | string                                   | All      | This student                       |
| `range?`     | [Attack range](../enums.md#attack-range) | Strikers | Any student with this attack range |
| `tank?`      | boolean                                  | Strikers | `true` for any tank                |
| `any?`       | boolean                                  | Specials | `true` for any student, or none    |

Use one of them per slot. The exception is `similar`, which compares students by their `range` and `tank`: send both along with the `studentId` of each striker, or nothing will match.

Specials match in either order. With a student in one special slot and `any` in the other, you find the defenses that have that student in either slot.
