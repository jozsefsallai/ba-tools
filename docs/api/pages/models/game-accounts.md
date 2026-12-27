---

title: Game accounts
description: The Blue Archive accounts you play on, which your other data belongs to.
icon: id-card
order: 15
---

A game account ties together what you keep about one account in the game: a [roster](./rosters.md#roster), a [recruitment account](./recruitment.md#recruitmentaccount), a [cafe account](./cafe-visits.md#cafeaccount), a [gift inventory](./gift-planner.md#giftinventory) and any number of [PVP logs](./pvp-tracker.md#pvplog). Each of them has the game account's id as `gameAccountId`.

They used to have accounts of their own, so data from before December 2026 has no `gameAccountId` until you move it to a game account. It keeps working the same way until then.

## GameAccount

Returned by the `/api/v1/me/game-accounts` endpoints and the `..._game_account` tools.

| Field                  | Type                                   | Description                                                                                                                                                               |
| ---------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                   | string                                 | **Read-only**                                                                                                                                                             |
| `createdAt`            | ISO date                               | **Read-only**                                                                                                                                                             |
| `name`                 | string                                 | Can't be empty. Usually your name in the game                                                                                                                             |
| `gameServer`           | [Game server](../enums.md#game-server) | Can't be `CN` while the account has a recruitment or cafe account                                                                                                         |
| `friendCode?`          | string                                 | 8 uppercase letters (A-Z). One that someone else uses on that server is a `409`. Only a roster needs it. In an update, `null` removes it, unless the account has a roster |
| `studentRepId?`        | string                                 | Id of the student representing the account. In an update, `null` removes it                                                                                               |
| `sortOrder?`           | number                                 | **Read-only.** Position in your list, lowest first. Accounts without one come last, the oldest first                                                                      |
| `rosterId`             | string or null                         | **Read-only.** Left out when listing accounts, like the other ids below                                                                                                   |
| `recruitmentAccountId` | string or null                         | **Read-only**                                                                                                                                                             |
| `cafeAccountId`        | string or null                         | **Read-only**                                                                                                                                                             |
| `giftInventoryId`      | string or null                         | **Read-only**                                                                                                                                                             |
| `pvpSeasonIds`         | array of strings                       | **Read-only.** The ids of its PVP logs                                                                                                                                    |

**To create one**, send `name` and `gameServer`.

Changing the `name`, `gameServer`, `friendCode` or `studentRepId` changes them on everything in the account that has them. PVP logs keep their own names.

Deleting a game account keeps everything that was in it, without a `gameAccountId`.

## Adding data to an account

- **New data:** send the `gameAccountId` when you create it.
- **Existing data:** update it with a `gameAccountId`. It takes the account's name and server. A PVP log keeps its name, and its season has to have started on that server. If the account already has one of its kind, that's a `409`. A roster takes its friend code along: if the account doesn't have one, it gets the roster's, and your account that had it before loses it. If it has a different one, that's a `409`.
- **Taking it out:** update it with `"gameAccountId": null`. It keeps the name, server and friend code it had.
