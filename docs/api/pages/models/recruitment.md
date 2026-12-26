---

title: Recruitment tracker
description: Recruitment accounts, sessions, pity and pull statistics.
icon: ticket
order: 12
---

An account holds sessions, and a session is what you pulled on a banner. All statistics are worked out for you.

Some terms used here:

- **Charge** is the pity count: how many pulls you made on a kind of banner since your last pickup student, from 0 to 200. It's separate for permanent and limited banners.
- **Soft pity** is charge 100, where a pickup student is a 50/50. **Hard pity** is charge 200, where one is guaranteed.
- **Rebate tickets** are worth 10 pulls. A session gives one at 70, 130, 150, 170, 270, 330, 350 and 370 pulls.

## RecruitmentAccount

Returned by the `/api/v1/me/recruitment/accounts` endpoints and the `..._recruitment_account` tools.

| Field                       | Type                                                 | Description                                                                                            |
| --------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `id`                        | string                                               | **Read-only**                                                                                          |
| `createdAt`                 | ISO date                                             | **Read-only**                                                                                          |
| `gameAccountId?`            | string                                               | The [game account](./game-accounts.md) it belongs to. In an update, `null` takes it out of its account |
| `name`                      | string                                               |                                                                                                        |
| `gameServer`                | [Game server](../enums.md#game-server)               | Any but `CN`                                                                                           |
| `permanentCharge`           | number                                               | Current charge on permanent banners, 0-200. Follows the latest session once there's one                |
| `limitedCharge`             | number                                               | Current charge on limited banners, 0-200. Follows the latest session once there's one                  |
| `archived?`                 | boolean                                              | Whether the account is archived. Can only be sent when updating                                        |
| `sortOrder?`                | number                                               | **Read-only.** Position in your list, lowest first                                                     |
| `aggregates?`               | [`RecruitmentAggregates`](#recruitmentaggregates)    | **Read-only.** Statistics over all sessions                                                            |
| `latestPermanentSessionId?` | string                                               | **Read-only.** The last session with permanent pulls                                                   |
| `latestLimitedSessionId?`   | string                                               | **Read-only.** The last session with limited pulls                                                     |
| `sessions?`                 | array of [`RecruitmentSession`](#recruitmentsession) | **Read-only.** The newest first. Left out when listing accounts                                        |

**To create one**, send `permanentCharge`, `limitedCharge` and a `gameAccountId`. The name and server come from the game account, which can only have one recruitment account. Without a game account, `name` and `gameServer` are required.

While it's in a game account, its `name` and `gameServer` can only be changed [there](./game-accounts.md#gameaccount). Sending a different one is a `409`.

## RecruitmentSession

Returned by the `.../sessions` endpoints and the `..._recruitment_session` tools.

| Field                              | Type                                             | Description                                                                                                                                                                |
| ---------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                               | string                                           | **Read-only**                                                                                                                                                              |
| `createdAt`                        | ISO date                                         | **Read-only**                                                                                                                                                              |
| `recruitmentAccountId`             | string                                           | **Read-only**                                                                                                                                                              |
| `name`                             | string                                           | Usually the banner                                                                                                                                                         |
| `date`                             | Unix ms                                          | A new session can't be earlier than the account's existing ones                                                                                                            |
| `isFestBanner?`                    | boolean                                          | Whether it was a Fest banner, with double the 3★ rate                                                                                                                      |
| `permanentPulls?`                  | number                                           | Pulls on the permanent banner, including free ones and rebate tickets                                                                                                      |
| `limitedPulls?`                    | number                                           | Pulls on limited banners, including free ones and rebate tickets                                                                                                           |
| `permanentStartCharge?`            | number                                           | Permanent charge when the session started, 0-200                                                                                                                           |
| `limitedStartCharge?`              | number                                           | Limited charge when the session started, 0-200                                                                                                                             |
| `pickupsObtained`                  | array of [`Pickup`](#pickup)                     | The pickup students you got, in order                                                                                                                                      |
| `threeStarCount`                   | number                                           | All 3★ students you got, pickups included                                                                                                                                  |
| `rebateTicketsUsed?`               | number                                           | Rebate tickets spent. At most one per 10 pulls that weren't free, and no more than you had                                                                                 |
| `freePulls?`                       | number                                           | How many of the pulls came from free recruitment campaigns. They count towards charge and rebate tickets, but cost nothing                                                 |
| `kind`                             | [Recruitment kind](../enums.md#recruitment-kind) | **Read-only.** Which banners were pulled on                                                                                                                                |
| `rebateTicketsFromPreviousSession` | number                                           | **Read-only.** Rebate tickets left over from the session before                                                                                                            |
| `startChargeOverrides?`            | object                                           | **Read-only.** The start charges (`permanent`, `limited`) that you set to something other than where the session before ended. They're kept when sessions are recalculated |
| `isLatest`                         | boolean                                          | **Read-only.** Whether it's the last session on one of its kinds of banner                                                                                                 |
| `stats`                            | [`RecruitmentStats`](#recruitmentstats)          | **Read-only**                                                                                                                                                              |
| `computedStats?`                   | [`RecruitmentStats`](#recruitmentstats)          | **Read-only.** The stored copy of `stats`. Use `stats`, which is always there                                                                                              |
| `startCharge`, `totalPulls`        | number                                           | **Read-only.** From when a session had only one kind of banner. Use the separate fields                                                                                    |

**To create one**, send every field that isn't read-only. Only `freePulls` can be left out, and is then 0.

Sessions build on each other, so changing or deleting one recalculates all later ones: they start at the charge the one before ended with, unless you had set their start charge yourself, and carry over its rebate tickets. If a later session's pickups can't fit anymore, the change is rejected with `400` and a message naming that session.

## Pickup

| Field       | Type                                             | Description                                                                                                                                                            |
| ----------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `studentId` | string                                           |                                                                                                                                                                        |
| `charge`    | number                                           | The charge the student came at, up to 200. The first one has to be above the start charge. The charge goes back to 0 after each pickup, so later ones count from there |
| `kind?`     | [Recruitment kind](../enums.md#recruitment-kind) | `permanent` or `limited`                                                                                                                                               |

## RecruitmentStats

The statistics of one session.

| Field                      | Type                                             | Description                                                        |
| -------------------------- | ------------------------------------------------ | ------------------------------------------------------------------ |
| `permanentEndCharge?`      | number                                           | Permanent charge after the session                                 |
| `limitedEndCharge?`        | number                                           | Limited charge after the session                                   |
| `endCharge`                | number                                           | From when a session had only one kind of banner. Use the two above |
| `pools?`                   | object                                           | A [`PoolStats`](#poolstats) each for `permanent` and `limited`     |
| `pickupCount`              | number                                           | Pickup students obtained                                           |
| `softPityWins`             | number                                           | 50/50s won                                                         |
| `softPityLosses`           | number                                           | 50/50s lost                                                        |
| `hardPities`               | number                                           | Pickups at charge 200                                              |
| `pickupClassifications`    | array of [`ClassifiedPickup`](#classifiedpickup) | The pickups, with where in the pity each came                      |
| `experiencedThreeStarRate` | number                                           | 3★ students per pull, in percent: `2.6` is 2.6%                    |
| `experiencedPURate`        | number                                           | Pickup students per pull, in percent                               |
| `pullsPerPU?`              | number                                           | Average pulls per pickup student. Missing without any              |
| `pullsPerThreeStar?`       | number                                           | Average pulls per 3★ student. Missing without any                  |
| `paidPulls`                | number                                           | Pulls that were neither free nor from rebate tickets               |
| `freePulls?`               | number                                           | Pulls from free recruitment campaigns                              |
| `rebatePulls`              | number                                           | Pulls from rebate tickets, 10 each                                 |
| `pyroxenesSpent`           | number                                           | 120 per paid pull                                                  |
| `pyroxenesSaved`           | number                                           | 120 per rebate pull                                                |
| `earnedRebateTickets`      | number                                           | Rebate tickets the session gave                                    |
| `rebateTicketsUsed`        | number                                           | Rebate tickets it used                                             |
| `remainingRebateTickets`   | number                                           | Rebate tickets left for the next session                           |

## PoolStats

| Field            | Type   | Description                     |
| ---------------- | ------ | ------------------------------- |
| `startCharge`    | number | Charge when the session started |
| `pulls`          | number | Pulls on this kind of banner    |
| `endCharge`      | number | Charge after the session        |
| `pickupCount`    | number | Pickup students obtained        |
| `softPityWins`   | number | 50/50s won                      |
| `softPityLosses` | number | 50/50s lost                     |
| `hardPities`     | number | Pickups at charge 200           |

## ClassifiedPickup

A [`Pickup`](#pickup) with one more field:

| Field            | Type                                                       | Description               |
| ---------------- | ---------------------------------------------------------- | ------------------------- |
| `classification` | [Pickup classification](../enums.md#pickup-classification) | Where in the pity it came |

## RecruitmentAggregates

Three sets of [`AggregateStats`](#aggregatestats): `permanent`, `limited`, and `fest` for limited pulls on Fest banners, which don't count in `limited`.

## AggregateStats

Totals over all of an account's sessions on one kind of banner. For a session on both kinds, the totals that aren't recorded separately are divided by their share of the pulls.

| Field                   | Type             | Description                                                                                                      |
| ----------------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------- |
| `sessionCount`          | number           |                                                                                                                  |
| `totalPulls`            | number           |                                                                                                                  |
| `paidPulls`             | number           | Pulls that were neither free nor from rebate tickets                                                             |
| `freePulls?`            | number           | Pulls from free recruitment campaigns                                                                            |
| `rebatePulls`           | number           | Pulls from rebate tickets                                                                                        |
| `pyroxenesSaved`        | number           | 120 per rebate pull                                                                                              |
| `totalThreeStars`       | number           | 3★ students obtained, pickups included                                                                           |
| `totalPickups`          | number           | Pickup students obtained                                                                                         |
| `naturalPickups`        | number           | Pickups before soft pity (`beforeSoftPity`)                                                                      |
| `softWinPickups`        | number           | Pickups from winning the 50/50 (`softWin`)                                                                       |
| `softLossPickups`       | number           | Pickups between soft and hard pity (`afterSoftPity`)                                                             |
| `hardPityPickups`       | number           | Pickups at hard pity (`hardPity`)                                                                                |
| `softPityWins`          | number           | 50/50s won                                                                                                       |
| `softPityLosses`        | number           | 50/50s lost                                                                                                      |
| `hardPities`            | number           | How many times hard pity was reached                                                                             |
| `pickupChargeHistogram` | array of numbers | How many pickups came at each charge: `pickupChargeHistogram[100]` is the ones at charge 100. It has 201 entries |
