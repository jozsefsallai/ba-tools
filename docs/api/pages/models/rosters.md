---

title: Rosters
description: The students of a game account, and how far each one is built.
icon: users
order: 8
---

## Roster

Returned by the `/api/v1/me/rosters` endpoints and the `..._roster` tools, and by `GET /api/v1/rosters/:gameServer/:friendCode` (`get_public_roster`) when it's public.

| Field           | Type                                       | Description                                                                    |
| --------------- | ------------------------------------------ | ------------------------------------------------------------------------------ |
| `id`            | string                                     | **Read-only**                                                                  |
| `createdAt`     | ISO date                                   | **Read-only**                                                                  |
| `name?`         | string                                     |                                                                                |
| `introduction?` | string                                     | Text on the roster's page, in Markdown                                         |
| `accountLevel`  | number                                     | The game account's level, 1-90                                                 |
| `studentRepId?` | string                                     | Id of the student representing the account                                     |
| `visibility`    | [Visibility](../enums.md#visibility)       | `public` lets anyone find it by game server and friend code                    |
| `gameServer`    | [Game server](../enums.md#game-server)     |                                                                                |
| `friendCode`    | string                                     | 8 uppercase letters (A-Z). Unique per game server: one that's taken is a `409` |
| `students`      | array of [`RosterStudent`](#rosterstudent) | The students the account owns                                                  |
| `lastUpdated`   | Unix ms                                    | **Read-only.** When it was last changed                                        |

**To create one**, send `accountLevel`, `visibility`, `gameServer` and `friendCode`. A new roster is always empty and doesn't accept `students`: add them by updating it. An update replaces the whole `students` list, so send every student, not only the ones that changed.

## RosterStudent

| Field                 | Type                                                         | Description                                            |
| --------------------- | ------------------------------------------------------------ | ------------------------------------------------------ |
| `studentId`           | string                                                       |                                                        |
| `level`               | number                                                       | 1-90                                                   |
| `starLevel`           | [Star level](../enums.md#star-level)                         |                                                        |
| `ueLevel?`            | [Unique Equipment level](../enums.md#unique-equipment-level) |                                                        |
| `relationshipRank`    | number                                                       | Bond rank, 1-100                                       |
| `ex`                  | number                                                       | EX skill level, 1-5                                    |
| `basic`               | number                                                       | Basic skill level, 1-10                                |
| `enhanced`            | number                                                       | Enhanced skill level, 1-10                             |
| `sub`                 | number                                                       | Sub skill level, 1-10                                  |
| `equipmentSlot1?`     | number                                                       | Tier in the first equipment slot, 0-10. `0` is empty   |
| `equipmentSlot2?`     | number                                                       | Tier in the second equipment slot, 0-10                |
| `equipmentSlot3?`     | number                                                       | Tier in the third equipment slot, 0-10                 |
| `equipmentSlot4?`     | number                                                       | Bond gear tier, 0-2. `0` is none                       |
| `attackLevel?`        | number                                                       | Attack talent level, 0-25                              |
| `hpLevel?`            | number                                                       | HP talent level, 0-25                                  |
| `healLevel?`          | number                                                       | Healing talent level, 0-25                             |
| `featuredBorrowSlot?` | [Borrow slot](../enums.md#borrow-slot)                       | The game mode the student is featured as borrowable in |

Every field without a `?` is required for each student you send.
