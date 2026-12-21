---

title: Banners and roadmap
description: Recruitment banners and everything else scheduled on the Global server.
icon: calendar-days
sidebarTitle: Banners & roadmap
order: 3
---

Both are about the Global server. Dates far ahead are projected from the Japanese server's schedule and can change.

## Banner

Returned as a list by `GET /api/v1/banners` (`list_banners`): the banners that haven't ended, by start date.

| Field                | Type                                       | Description                                   |
| -------------------- | ------------------------------------------ | --------------------------------------------- |
| `id`                 | string                                     |                                               |
| `name`               | string or null                             | Set for banners with a name of their own      |
| `startDate`          | ISO date                                   |                                               |
| `endDate`            | ISO date                                   |                                               |
| `freePulls`          | number                                     | Free pulls given during the banner, or `0`    |
| `isSelectablePickup` | boolean                                    | Whether you pick the pickup students yourself |
| `pickupStudents`     | array of [`BannerStudent`](#bannerstudent) |                                               |
| `createdAt`          | ISO date                                   | When it was added                             |
| `updatedAt`          | ISO date                                   | When it last changed                          |

## BannerStudent

| Field                   | Type                                   | Description                              |
| ----------------------- | -------------------------------------- | ---------------------------------------- |
| `id`                    | string                                 | Student id                               |
| `devName`               | string                                 | Internal name                            |
| `schaleDbId`            | number                                 | The game's numeric id                    |
| `name`                  | string                                 | English name                             |
| `lastName`, `firstName` | string                                 | English names, without the variant       |
| `combatRole`            | [Combat role](../enums.md#combat-role) |                                          |
| `attackType`            | [Attack type](../enums.md#attack-type) |                                          |
| `rarity`                | number                                 | Initial stars, 1-3                       |
| `isFestGlobal`          | boolean                                | Whether it's a Fest student on Global    |
| `isLimitedGlobal`       | boolean                                | Whether it's a limited student on Global |

## RoadmapItem

Returned as a list by `GET /api/v1/roadmap` (`get_roadmap`). Every item has these fields:

| Field        | Type                                               | Description                                                                |
| ------------ | -------------------------------------------------- | -------------------------------------------------------------------------- |
| `id`         | string                                             |                                                                            |
| `kind`       | [Roadmap item kind](../enums.md#roadmap-item-kind) | Decides the other fields, listed below                                     |
| `startDate`  | ISO date                                           |                                                                            |
| `endDate`    | ISO date                                           | `2099-12-31T23:59:59.000Z` for permanent additions, such as story chapters |
| `createdAt?` | ISO date                                           | When it was added                                                          |

### Banner items

`kind` is `banner`.

| Field                | Type                                         | Description                                   |
| -------------------- | -------------------------------------------- | --------------------------------------------- |
| `name`               | string or null                               | Set for banners with a name of their own      |
| `freePulls`          | number                                       | Free pulls given during the banner, or `0`    |
| `isSelectablePickup` | boolean                                      | Whether you pick the pickup students yourself |
| `students`           | array of [`RoadmapStudent`](#roadmapstudent) | The pickup students                           |

### Raid items

`kind` is `raid`, or `frr` for Final Restriction Release. Grand Assaults stay in the list for two months after they end.

| Field                   | Type                                                                                 | Description                                                         |
| ----------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| `type`                  | [Raid type](../enums.md#raid-type)                                                   | Decides which of the next four fields is set. The others are `null` |
| `raidBoss`              | [Raid boss](../enums.md#raid-boss) or null                                           | For `Raid` and `EliminateRaid`                                      |
| `multiFloorRaidBoss`    | [Final Restriction Release boss](../enums.md#final-restriction-release-boss) or null | For `MultiFloorRaid`                                                |
| `worldRaidBoss`         | [Allied Operation boss](../enums.md#allied-operation-boss) or null                   | For `WorldRaid`                                                     |
| `timeAttackDungeonType` | [Drill type](../enums.md#drill-type) or null                                         | For `TimeAttackDungeon`                                             |
| `attackTypes`           | array of [Attack type](../enums.md#attack-type)                                      | The enemies' attack types. Empty when not known                     |
| `defenseTypes`          | array of [Defense type](../enums.md#defense-type)                                    | The enemies' armor types                                            |
| `terrains`              | array of [Terrain](../enums.md#terrain)                                              |                                                                     |
| `rooms`                 | array of [`RaidRoom`](#raidroom)                                                     | A Grand Assault's rooms, one per armor type. Empty for other raids  |

### Event items

`kind` is `event`.

| Field          | Type                                               | Description                            |
| -------------- | -------------------------------------------------- | -------------------------------------- |
| `name`         | string                                             |                                        |
| `internalId`   | string                                             | The game's id for the event            |
| `type`         | [Event type](../enums.md#event-type)               | New, a rerun, or permanent             |
| `eventStudent` | object with the student's `id` and `name`, or null | The welfare student given in the event |

### Story items

`kind` is `story`.

| Field          | Type                                 | Description                                                         |
| -------------- | ------------------------------------ | ------------------------------------------------------------------- |
| `name`         | string                               | The chapter's title                                                 |
| `label`        | string or null                       | Where it is in the story, like `Act 2, Volume 2, Chapter 1, Part 1` |
| `internalId`   | string                               | Our id for the chapter                                              |
| `type`         | [Story type](../enums.md#story-type) |                                                                     |
| `episodeCount` | number                               | How many episodes are added                                         |

### Bonus items

`kind` is `bonus`.

| Field           | Type                                 | Description                          |
| --------------- | ------------------------------------ | ------------------------------------ |
| `type`          | [Bonus type](../enums.md#bonus-type) | What gives more rewards              |
| `bonusMultiply` | number                               | How many times the rewards, like `2` |

### Other items

| `kind`                  | Fields                                              |
| ----------------------- | --------------------------------------------------- |
| `workLog`, `battlePass` | `name` (string)                                     |
| `etc`                   | `label` (string) and `description` (string or null) |

## RoadmapStudent

| Field             | Type    | Description                              |
| ----------------- | ------- | ---------------------------------------- |
| `id`              | string  | Student id                               |
| `name`            | string  | English name                             |
| `rarity`          | number  | Initial stars, 1-3                       |
| `isFestGlobal`    | boolean | Whether it's a Fest student on Global    |
| `isLimitedGlobal` | boolean | Whether it's a limited student on Global |

## RaidRoom

| Field          | Type                                              | Description                   |
| -------------- | ------------------------------------------------- | ----------------------------- |
| `attackTypes`  | array of [Attack type](../enums.md#attack-type)   |                               |
| `defenseTypes` | array of [Defense type](../enums.md#defense-type) | The boss's armor in this room |
| `terrains`     | array of [Terrain](../enums.md#terrain)           |                               |
| `hasTorment`   | boolean                                           | Whether Torment is available  |
| `hasLunatic`   | boolean                                           | Whether Lunatic is available  |
