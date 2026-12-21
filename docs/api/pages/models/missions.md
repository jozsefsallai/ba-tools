---

title: Missions
description: Campaign missions, their drops and enemies, and the routes that clear them.
icon: map
order: 4
---

## MissionSummary

A main story campaign mission. Returned as a list by `GET /api/v1/missions` (`list_missions`), by area, difficulty and mission number.

| Field              | Type                                                 | Description                                                                                                                                                                  |
| ------------------ | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `label`            | string                                               | Area and mission number, with `H` for Hard: `1-1`, `25-3H`. Use it in `GET /api/v1/missions/:label`                                                                          |
| `chapter`          | number                                               | The area                                                                                                                                                                     |
| `stage`            | number                                               | The mission's number in the area                                                                                                                                             |
| `difficulty`       | [Mission difficulty](../enums.md#mission-difficulty) |                                                                                                                                                                              |
| `cost`             | number                                               | AP to enter                                                                                                                                                                  |
| `terrain`          | [Terrain](../enums.md#terrain)                       |                                                                                                                                                                              |
| `recommendedLevel` | number                                               |                                                                                                                                                                              |
| `echelonCount`     | number                                               | How many teams can be deployed                                                                                                                                               |
| `starTurns`        | number                                               | Clear within this many turns for a star                                                                                                                                      |
| `starSRanks`       | number                                               | Win this many battles with an S rank for a star                                                                                                                              |
| `challengeTurns`   | number or null                                       | Clear within this many turns for the mission's challenge, if it has one                                                                                                      |
| `fastestTurns`     | number or null                                       | The fewest turns it can be cleared in, or `null` when no route was found                                                                                                     |
| `isReleasedGlobal` | boolean                                              | Whether Global has the mission                                                                                                                                               |
| `url`              | string                                               | The mission's page on the site, with an animated guide                                                                                                                       |
| `mapImageUrl`      | string                                               | A PNG of the map at turn 1 of the `fastest` route, with each team's start tile in the color of its attack type. It has a transparent background and is up to 1520×916 pixels |
| `drops`            | array of [`MissionDrop`](#missiondrop)               | Every reward                                                                                                                                                                 |

## MissionDrop

| Field         | Type                                           | Description                                                  |
| ------------- | ---------------------------------------------- | ------------------------------------------------------------ |
| `tag`         | [Drop tag](../enums.md#drop-tag)               | A regular drop, a rare one, or a one-time reward             |
| `parcelType`  | [Parcel type](../enums.md#parcel-type)         | The kind of item. Pyroxenes are `Currency`                   |
| `parcelId`    | number                                         | The item's id in the game. Only unique within a `parcelType` |
| `name`        | string or null                                 | English name                                                 |
| `nameJP`      | string or null                                 | Japanese name                                                |
| `rarity`      | [Item rarity](../enums.md#item-rarity) or null |                                                              |
| `iconUrl`     | string or null                                 |                                                              |
| `amount`      | number                                         | How many drop at once                                        |
| `probability` | number                                         | From 0 to 1: `0.25` is 25%                                   |

## Mission

A mission with its map and routes. Returned by `GET /api/v1/missions/:label` (`get_mission`). It has every field of [`MissionSummary`](#missionsummary), and these:

| Field                  | Type                                     | Description                                                                                 |
| ---------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------- |
| `enemies`              | array of [`MissionEnemy`](#missionenemy) | The enemies on the map at the start                                                         |
| `hasBox`               | boolean                                  | Whether the map has a Pyroxene box                                                          |
| `routeSearchExhausted` | boolean                                  | Whether the solver gave up before trying everything (too many turns or states)              |
| `routes`               | array of [`MissionRoute`](#missionroute) | Up to three routes, one per [route kind](../enums.md#route-kind). Empty when none was found |

Routes are for Concentrated Command, and come from the same solver as the site's mission pages.

## MissionEnemy

| Field          | Type                                              | Description                                           |
| -------------- | ------------------------------------------------- | ----------------------------------------------------- |
| `entityId`     | number                                            | Identifies the enemy in the routes                    |
| `x`, `y`       | number                                            | Its [tile](#tile)                                     |
| `grade`        | [Enemy grade](../enums.md#enemy-grade)            |                                                       |
| `boss`         | boolean                                           | Whether `grade` is `Boss`                             |
| `ai`           | [Enemy behavior](../enums.md#enemy-behavior)      | What it does in the enemy phase                       |
| `moveRange`    | number                                            | How many tiles it can move per turn                   |
| `defenseType`  | [Defense type](../enums.md#defense-type) or null  | The most common armor type in its battle              |
| `defenseTypes` | array of [Defense type](../enums.md#defense-type) | All armor types in its battle, the most common first  |
| `attackTypes`  | array of [Attack type](../enums.md#attack-type)   | All attack types in its battle, the most common first |

## MissionRoute

| Field         | Type                                 | Description                              |
| ------------- | ------------------------------------ | ---------------------------------------- |
| `kind`        | [Route kind](../enums.md#route-kind) |                                          |
| `turnCount`   | number                               | Turns it takes                           |
| `battles`     | number                               | Battles fought                           |
| `withdrawals` | number                               | Battles a team withdraws from            |
| `takesBox`    | boolean                              | Whether it picks up the Pyroxene box     |
| `teams`       | array of [`RouteTeam`](#routeteam)   | The teams, in the order they're deployed |
| `turns`       | array of [`RouteTurn`](#routeturn)   | What happens, turn by turn               |

## RouteTeam

| Field        | Type                                           | Description                                                                                                    |
| ------------ | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `team`       | string                                         | Its name: `A`, `B`, `C`, ...                                                                                   |
| `start`      | [`Tile`](#tile)                                | The start tile it's deployed on                                                                                |
| `attackType` | [Attack type](../enums.md#attack-type) or null | The attack type to bring: the one that's effective against the armor it fights most. `null` if it never fights |
| `battles`    | array of [`RouteBattle`](#routebattle)         | Its battles, in order                                                                                          |

## RouteBattle

| Field         | Type                                             | Description                                   |
| ------------- | ------------------------------------------------ | --------------------------------------------- |
| `defenseType` | [Defense type](../enums.md#defense-type) or null | The enemy's main armor                        |
| `boss`        | boolean                                          | Whether it's the boss                         |
| `withdrawn`   | boolean                                          | Whether the team withdraws instead of winning |

## RouteTurn

The parts are in the order they play out.

| Field               | Type                                     | Description                                                               |
| ------------------- | ---------------------------------------- | ------------------------------------------------------------------------- |
| `turn`              | number                                   | From 1                                                                    |
| `start.enemy`       | array of [`EnemyAction`](#enemyaction)   | Enemies moved by map events before the player phase                       |
| `start.evacuations` | array of [`PlayerAction`](#playeraction) | Teams moved to a start tile by the game, because their own tile went away |
| `player`            | array of [`PlayerAction`](#playeraction) | The player phase: what each team does, in order                           |
| `enemy`             | array of [`EnemyAction`](#enemyaction)   | The enemy phase                                                           |
| `evacuations`       | array of [`PlayerAction`](#playeraction) | Teams moved by the game after the enemy phase                             |

## PlayerAction

Every action has these:

| Field  | Type            | Description                                          |
| ------ | --------------- | ---------------------------------------------------- |
| `type` | string          | `move`, `swap`, `teleport`, `evacuate` or `withdraw` |
| `team` | string          | The team's name                                      |
| `from` | [`Tile`](#tile) |                                                      |
| `to`   | [`Tile`](#tile) |                                                      |

The rest depends on `type`:

| `type`     | What happens                                                                                      | More fields                                           |
| ---------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `move`     | The team moves one tile                                                                           | `direction`, `attacks`, `picksUpBox`, `togglesSwitch` |
| `swap`     | It trades places with the team next to it                                                         | `otherTeam`                                           |
| `teleport` | It goes through a portal, which doesn't use up its move                                           | `attacks`                                             |
| `evacuate` | The game moves it to a start tile, because its tile went away                                     |                                                       |
| `withdraw` | It attacks the enemy, then withdraws from the battle. The team leaves the map and the enemy stays | `direction`, `attacks`                                |

| Field           | Type                                               | Description                                                   |
| --------------- | -------------------------------------------------- | ------------------------------------------------------------- |
| `direction`     | [Map direction](../enums.md#map-direction) or null |                                                               |
| `attacks`       | [`EnemyReference`](#enemyreference) or null        | The enemy on the tile it goes to. Never `null` for `withdraw` |
| `picksUpBox`    | boolean                                            | Whether it picks up the Pyroxene box                          |
| `togglesSwitch` | boolean                                            | Whether it steps on a switch                                  |
| `otherTeam`     | string                                             | The name of the team it trades places with                    |

## EnemyAction

| Field            | Type                                               | Description                                                       |
| ---------------- | -------------------------------------------------- | ----------------------------------------------------------------- |
| `type`           | string                                             | `move` or `attack`                                                |
| `enemy`          | [`EnemyReference`](#enemyreference)                |                                                                   |
| `from`           | [`Tile`](#tile)                                    |                                                                   |
| `to`             | [`Tile`](#tile)                                    |                                                                   |
| `direction`      | [Map direction](../enums.md#map-direction) or null |                                                                   |
| `scripted`       | boolean                                            | Whether a map event moves it, not its own behavior                |
| `team?`          | string                                             | The team it attacks. Only for `attack`                            |
| `teamWithdraws?` | boolean                                            | Whether the team withdraws instead of fighting. Only for `attack` |

## EnemyReference

| Field         | Type                                             | Description                                               |
| ------------- | ------------------------------------------------ | --------------------------------------------------------- |
| `entityId`    | number                                           | The enemy with this `entityId` in the mission's `enemies` |
| `boss`        | boolean                                          | Repeated from there                                       |
| `defenseType` | [Defense type](../enums.md#defense-type) or null | Repeated from there                                       |

## Tile

| Field | Type   | Description |
| ----- | ------ | ----------- |
| `x`   | number |             |
| `y`   | number |             |

Tiles use cube coordinates, where the third one is always `z = -x - y`. The distance between two tiles is the largest of the differences of their `x`, `y` and `z`.
