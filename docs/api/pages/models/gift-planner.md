---

title: Gift planner
description: Gift inventories, the students you plan gifts for, and their bond progress.
icon: heart
order: 9
---

An inventory holds the gifts you own, and its targets are the students you plan to give them to. The [gifts page](./gifts.md) has the gifts themselves and the bond rank table.

Bond EXP comes in two forms here. **Total EXP** counts from rank 1, from 0 to 240,225. **Rank EXP** counts from the start of the current rank, like the 950 in the game's `950 / 6925`.

## GiftInventory

Returned by the `/api/v1/me/gift-inventories` endpoints and the `..._gift_inventory` tools.

| Field            | Type                                                                                  | Description                                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `id`             | string                                                                                | **Read-only**                                                                                                      |
| `createdAt`      | ISO date                                                                              | **Read-only**                                                                                                      |
| `gameAccountId?` | string                                                                                | The [game account](./game-accounts.md) it belongs to. In an update, `null` takes it out of its account             |
| `name?`          | string                                                                                |                                                                                                                    |
| `gifts`          | array of [`GiftCount`](#giftcount)                                                    | The gifts you own                                                                                                  |
| `giftBoxes?`     | number                                                                                | How many gift boxes you own                                                                                        |
| `targets`        | array of [`GiftTarget`](#gifttarget), or of [`GiftTargetSummary`](#gifttargetsummary) | **Read-only.** Summaries when listing inventories, full targets otherwise. They have their own endpoints and tools |

Nothing is required to create one. With a `gameAccountId`, the name comes from the game account, which can only have one gift inventory. While it's in a game account, its `name` can only be changed [there](./game-accounts.md#gameaccount). Sending a different one is a `409`.

## GiftCount

| Field      | Type    | Description                                                                                |
| ---------- | ------- | ------------------------------------------------------------------------------------------ |
| `id`       | number  | [Gift](./gifts.md#gift) id                                                                 |
| `count`    | number  | How many                                                                                   |
| `enabled?` | boolean | **Read-only.** Only on targets: whether the gift counts towards the plan (`count` above 0) |

The MCP tools add the gift's `name` to each entry and leave out `enabled`.

## GiftTargetSummary

| Field       | Type                            | Description                    |
| ----------- | ------------------------------- | ------------------------------ |
| `id`        | string                          | The target's id                |
| `studentId` | string                          |                                |
| `targetExp` | number or null                  | Total EXP to reach             |
| `current`   | [`RankProgress`](#rankprogress) | The student's rank and EXP now |

## GiftTarget

Returned by the `/api/v1/me/gift-inventories/:id/targets` endpoints and the `..._gift_target` tools, and as part of an inventory.

| Field             | Type                                    | Description                                                                                        |
| ----------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `id`              | string                                  | **Read-only**                                                                                      |
| `createdAt`       | ISO date                                | **Read-only**                                                                                      |
| `giftInventoryId` | string                                  | **Read-only**                                                                                      |
| `studentId`       | string                                  | An inventory has one target per student: a second one is a `409`                                   |
| `currentExp`      | number                                  | Total EXP the student has now                                                                      |
| `targetExp?`      | number                                  | Total EXP to reach. For a rank, use its `totalExp` from the [bond rank table](./gifts.md#bondrank) |
| `gifts`           | array of [`GiftCount`](#giftcount)      | The gifts planned for the student                                                                  |
| `giftBoxCount?`   | number                                  | The gift boxes planned for the student                                                             |
| `useGiftBoxes?`   | boolean                                 | **Read-only.** Whether the gift boxes count towards the plan (`giftBoxCount` above 0)              |
| `progress`        | [`BondProgress`](#bondprogress) or null | **Read-only.** What the bond calculator shows. `null` if the student doesn't exist                 |

**To create one**, only `studentId` is required.

### Setting the current EXP

You can send the current EXP in different ways, but only one at a time. The last three are only for sending, and never come back in responses.

| Field            | Type   | Description                                                                                                                                         |
| ---------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `currentExp`     | number | Total EXP                                                                                                                                           |
| `currentRank`    | number | Bond rank, 1-100. When you only send `currentRankExp`, it's the saved rank, or rank 1 for a new target                                              |
| `currentRankExp` | number | Rank EXP, sent with or without `currentRank`. Has to be less than the rank's `rankExpRequired`. Defaults to 0                                       |
| `addExp`         | number | Updates only: EXP to add to the saved total, or to take away if it's negative. It's added again each time, so don't repeat an update that succeeded |

For `950 / 6925` at rank 97, send `"currentRank": 97` and `"currentRankExp": 950`.

## BondProgress

| Field                | Type                                        | Description                                                                                                                            |
| -------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `current`            | [`RankProgress`](#rankprogress)             | The student now                                                                                                                        |
| `planned.giftExp`    | number                                      | EXP the planned gifts give                                                                                                             |
| `planned.giftBoxExp` | number                                      | EXP the planned gift boxes give                                                                                                        |
| `planned.totalExp`   | number                                      | Both together                                                                                                                          |
| `projected`          | [`RankProgress`](#rankprogress)             | The student after getting the planned gifts and boxes                                                                                  |
| `target`             | [`TargetProgress`](#targetprogress) or null | `null` without a `targetExp`                                                                                                           |
| `remaining?`         | [`RemainingExp`](#remainingexp) or null     | Ways to gain the EXP that's still missing after the planned gifts, or `null` when none is. Left out of the targets inside an inventory |

## RankProgress

| Field             | Type           | Description                                           |
| ----------------- | -------------- | ----------------------------------------------------- |
| `rank`            | number         | Bond rank, 1-100                                      |
| `exp`             | number         | Total EXP                                             |
| `rankExp`         | number or null | Rank EXP. `null` at rank 100                          |
| `rankExpRequired` | number or null | Rank EXP needed for the next rank. `null` at rank 100 |
| `expToNextRank`   | number or null | EXP left until the next rank. `null` at rank 100      |

## TargetProgress

| Field                 | Type    | Description                                        |
| --------------------- | ------- | -------------------------------------------------- |
| `rank`                | number  | The rank that `targetExp` is in                    |
| `exp`                 | number  | Total EXP to reach                                 |
| `expNeeded`           | number  | EXP needed from now                                |
| `expNeededAfterGifts` | number  | EXP still needed after the planned gifts and boxes |
| `reachedWithGifts`    | boolean | Whether the planned gifts and boxes are enough     |

## RemainingExp

| Field                     | Type                                                      | Description                                                                        |
| ------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `expNeeded`               | number                                                    | The missing EXP                                                                    |
| `singleSource`            | array of [`SingleSource`](#singlesource)                  | How many it takes with only one kind of gift, or only headpats                     |
| `optimal.totalExp`        | number                                                    | `expNeeded` rounded up to a multiple of 15, which the two below add up to          |
| `optimal.withSSRGifts`    | object of numbers by [EXP source](../enums.md#exp-source) | The fewest gifts and headpats that add up to exactly that: how many of each source |
| `optimal.withoutSSRGifts` | object of numbers by [EXP source](../enums.md#exp-source) | The same without SSR gifts                                                         |
| `lessons`                 | array of [`LessonOption`](#lessonoption)                  | How many lessons it takes at each location rank                                    |

## SingleSource

| Field       | Type                                 | Description            |
| ----------- | ------------------------------------ | ---------------------- |
| `source`    | [EXP source](../enums.md#exp-source) |                        |
| `expEach`   | number                               | EXP one gives          |
| `count`     | number                               | How many it takes      |
| `wastedExp` | number                               | EXP over what's needed |

## LessonOption

| Field                | Type   | Description                                |
| -------------------- | ------ | ------------------------------------------ |
| `level`              | number | Lesson level                               |
| `minRank`, `maxRank` | number | The location ranks it covers               |
| `exp`                | number | EXP a lesson gives                         |
| `bonusExp`           | number | Extra EXP when the lesson gets a bonus     |
| `bonusChance`        | number | Chance of the bonus, from 0 to 1           |
| `count`              | number | Lessons it takes without any bonus         |
| `countWithBonus`     | number | Lessons it takes with the bonus every time |
| `expectedCount`      | number | Lessons it takes on average                |
