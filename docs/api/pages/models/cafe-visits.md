---

title: Cafe visit tracker
description: Who visited your cafes, who you invited, and the furniture that attracts them.
icon: coffee
order: 13
---

Visitors change at 04:00 and 16:00 JST (19:00 and 07:00 UTC) on every server. Each of those twelve hours is a **cycle**, identified by the time it started. When you send a cycle, any time inside it works: it's moved to the start for you. A cycle has to have started already, and can't be from before the game's release in February 2021.

Some students have two modes with an id each, like the tank and dealer versions of Hoshino (Armed). The tracker counts them as one student, so an id you send can come back as the other one.

## CafeAccount

Returned by the `/api/v1/me/cafe/accounts` endpoints and the `..._cafe_account` tools. Every account has two cafes.

| Field                | Type                                   | Description                                                                                            |
| -------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `id`                 | string                                 | **Read-only**                                                                                          |
| `createdAt`          | ISO date                               | **Read-only**                                                                                          |
| `gameAccountId?`     | string                                 | The [game account](./game-accounts.md) it belongs to. In an update, `null` takes it out of its account |
| `name`               | string                                 | Can't be empty                                                                                         |
| `gameServer`         | [Game server](../enums.md#game-server) | Any but `CN`                                                                                           |
| `archived?`          | boolean                                | Whether the account is archived. Can only be sent when updating                                        |
| `pinnedStudentIds?`  | array of strings                       | Up to 12 students to keep an eye on, highlighted on the site. Can only be sent when updating           |
| `sortOrder?`         | number                                 | **Read-only.** Position in your list, lowest first                                                     |
| `trackedCycles`      | number                                 | **Read-only.** Cycles with recorded visitors                                                           |
| `visitCount`         | number                                 | **Read-only.** Visits recorded, counting each student                                                  |
| `lastCycleStart`     | Unix ms or null                        | **Read-only.** The latest cycle with recorded visitors                                                 |
| `inviteCount?`       | number                                 | **Read-only.** Invites recorded. Left out when listing accounts                                        |
| `placedFurniture?`   | number                                 | **Read-only.** Furniture records that are still placed. Left out when listing accounts                 |
| `currentCycleStart?` | Unix ms                                | **Read-only.** The cycle running now. Left out when listing accounts                                   |

**To create one**, send a `gameAccountId`. The name and server come from the game account, which can only have one cafe account. Without a game account, `name` and `gameServer` are required.

While it's in a game account, its `name` and `gameServer` can only be changed [there](./game-accounts.md#gameaccount). Sending a different one is a `409`.

## CafeVisit

The visitors of one cafe in one cycle. Returned by the `.../visits` endpoints, `list_cafe_visits` and `save_cafe_visits`.

| Field           | Type                                   | Description                                                                                     |
| --------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `id`            | string                                 | **Read-only**                                                                                   |
| `createdAt`     | ISO date                               | **Read-only**                                                                                   |
| `cafeAccountId` | string                                 | **Read-only**                                                                                   |
| `cafe`          | [Cafe number](../enums.md#cafe-number) |                                                                                                 |
| `cycleStart`    | Unix ms                                |                                                                                                 |
| `studentIds`    | array of strings                       | The 1 to 5 students in the cafe's Visiting Student List. Students you invited don't belong here |

**To record visits**, send `{ "visits": [...] }` with 1 to 100 entries, each with a `cafe`, `cycleStart` and `studentIds`. An entry replaces what was recorded for the same cafe and cycle. A student can't be in both cafes in the same cycle.

## CafeInvite

A student you invited with a ticket. Returned by the `.../invites` endpoints, `list_cafe_invites` and `save_cafe_invite`.

| Field           | Type                                   | Description                      |
| --------------- | -------------------------------------- | -------------------------------- |
| `id`            | string                                 | **Read-only**                    |
| `createdAt`     | ISO date                               | **Read-only**                    |
| `cafeAccountId` | string                                 | **Read-only**                    |
| `cafe`          | [Cafe number](../enums.md#cafe-number) |                                  |
| `kind`          | [Invite kind](../enums.md#invite-kind) |                                  |
| `cycleStart`    | Unix ms                                | The cycle the ticket was used in |
| `studentId`     | string                                 |                                  |

All fields that aren't read-only are required. Each cafe takes one invite of each kind per day, so recording another one replaces it.

## CafeFurniture

Interactive furniture you placed. Returned by the `.../furniture` endpoints and the `..._cafe_furniture` tools.

| Field           | Type                                   | Description                                                                                                                              |
| --------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `id`            | string                                 | **Read-only**                                                                                                                            |
| `createdAt`     | ISO date                               | **Read-only**                                                                                                                            |
| `cafeAccountId` | string                                 | **Read-only**                                                                                                                            |
| `cafe`          | [Cafe number](../enums.md#cafe-number) |                                                                                                                                          |
| `furnitureId`   | number                                 | The [piece](./gifts.md#interactivefurniture)                                                                                             |
| `count`         | number                                 | Copies placed, 1-99                                                                                                                      |
| `placedOn`      | Unix ms                                | The cycle it was placed in                                                                                                               |
| `removedOn?`    | Unix ms                                | The cycle it was removed in, later than `placedOn`. Missing while it's still placed. Send `null` in an update to mark it as placed again |
| `studentIds`    | array of strings                       | **Read-only.** The students the piece attracts                                                                                           |

**To create one**, send `cafe`, `furnitureId`, `count` and `placedOn`.

A cycle's visitors are picked when it starts. That's why furniture counts from the cycle after `placedOn`, up to and including `removedOn`.

## CafeStatistics

Returned by `GET .../statistics` (`get_cafe_statistics`).

| Field           | Type                                       | Description                                                     |
| --------------- | ------------------------------------------ | --------------------------------------------------------------- |
| `from`          | Unix ms or null                            | Start of the first month counted, or `null` for no limit        |
| `to`            | Unix ms or null                            | End of the last month counted, or `null` for no limit           |
| `trackedCycles` | number                                     | Cycles with recorded visitors                                   |
| `totalVisits`   | number                                     | Visits, counting each student                                   |
| `firstCycle`    | Unix ms or null                            | The first cycle with recorded visitors                          |
| `lastCycle`     | Unix ms or null                            | The last one                                                    |
| `students`      | array of [`StudentVisits`](#studentvisits) | Every student who visited or was invited, the most visits first |

Statistics are kept by game month, which starts at 04:00 JST on the 1st. A range always covers whole months, so the `from` and `to` you get back can be wider than what you asked for.

## StudentVisits

| Field            | Type                                           | Description                                                                           |
| ---------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------- |
| `studentId`      | string                                         |                                                                                       |
| `visits`         | number                                         | Cycles they visited in                                                                |
| `rate`           | number                                         | The share of `trackedCycles` they visited in, from 0 to 1                             |
| `visitsPerDay`   | number                                         | The same per day, 2 at most                                                           |
| `visitsByCafe`   | object                                         | Visits to each cafe, under the keys `"1"` and `"2"`                                   |
| `lastVisit`      | Unix ms                                        | The last cycle they visited in, or `0` if they never did                              |
| `invites.normal` | number                                         | Times invited with the regular ticket                                                 |
| `invites.bonus`  | number                                         | Times invited with the Bonus Invitation                                               |
| `furniture?`     | array of [`FurnitureEffect`](#furnitureeffect) | How often they visited with and without their furniture. Missing when none was placed |

## FurnitureEffect

| Field    | Type   | Description                                                                                                       |
| -------- | ------ | ----------------------------------------------------------------------------------------------------------------- |
| `copies` | number | Copies of the student's furniture in the cafe. `0` is without any                                                 |
| `cycles` | number | Cycles with that many copies. The two cafes are counted separately, so it can add up to more than `trackedCycles` |
| `visits` | number | Visits in those cycles                                                                                            |
| `rate`   | number | `visits / cycles`, from 0 to 1                                                                                    |
