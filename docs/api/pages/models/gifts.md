---

title: Gifts and furniture
description: Gifts, the bond rank table and interactive cafe furniture.
icon: gift
sidebarTitle: Gifts & furniture
order: 2
---

## Gift

Returned as a list by `GET /api/v1/gifts` (`search_gifts`), and one at a time by `GET /api/v1/gifts/:id` (`get_gift`).

| Field               | Type                                   | Description                                                                                          |
| ------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `id`                | number                                 | Gift id, as used in `gifts` lists of the [gift planner](./gift-planner.md)                           |
| `name`              | string                                 | English name                                                                                         |
| `nameJP`            | string                                 | Japanese name                                                                                        |
| `rarity`            | [Item rarity](../enums.md#item-rarity) | `SR` or `SSR`                                                                                        |
| `expValue`          | number                                 | Base bond EXP, multiplied by [how much the student likes it](#exp-of-a-gift)                         |
| `iconName`          | string                                 | The game's name for the icon                                                                         |
| `iconUrl`           | string                                 |                                                                                                      |
| `isLovedByEveryone` | boolean                                | Whether every student prefers it, like the bouquets. The three lists below are empty for these gifts |
| `adoredBy`          | array of [`GiftStudent`](#giftstudent) | The students who adore it                                                                            |
| `lovedBy`           | array of [`GiftStudent`](#giftstudent) | The students who love it                                                                             |
| `likedBy`           | array of [`GiftStudent`](#giftstudent) | The students who like it                                                                             |
| `description?`      | string or null                         | English description. Only when getting one gift                                                      |
| `descriptionJP?`    | string or null                         | Japanese description. Only when getting one gift                                                     |

### EXP of a gift

A gift gives its `expValue` times a multiplier:

| The student...    | `SR` gift | `SSR` gift |
| ----------------- | --------- | ---------- |
| adores it         | 4         | 4          |
| loves it          | 3         | 3          |
| likes it          | 2         | 2          |
| has no preference | 1         | 2          |

Every student adores an `isLovedByEveryone` gift with an `expValue` of 60 (240 EXP), and loves the others (60 EXP).

## GiftStudent

| Field  | Type   | Description  |
| ------ | ------ | ------------ |
| `id`   | string | Student id   |
| `name` | string | English name |

## BondRank

A row of the bond EXP table. Returned as a list by `GET /api/v1/bond-ranks` (`list_bond_ranks`).

| Field             | Type           | Description                                                                                  |
| ----------------- | -------------- | -------------------------------------------------------------------------------------------- |
| `rank`            | number         | 1-100                                                                                        |
| `totalExp`        | number         | The total EXP the rank starts at, counted from rank 1. Use it as a gift target's `targetExp` |
| `rankExpRequired` | number or null | The EXP within the rank needed for the next one. `null` at rank 100                          |

In the game, progress like `350 / 1465` shows the EXP within the rank and its `rankExpRequired`.

## InteractiveFurniture

A piece of cafe furniture that students interact with, which makes them a little more likely to visit the cafe it's in. Returned as a list by `GET /api/v1/furniture` (`list_interactive_furniture`).

| Field                                  | Type                                                 | Description                                                                               |
| -------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `id`                                   | number                                               | Furniture id, used as `furnitureId` in the [cafe tracker](./cafe-visits.md#cafefurniture) |
| `name`                                 | string or null                                       | English name. `null` when Global doesn't have the piece yet                               |
| `nameJP`, `nameKR`, `nameTW`, `nameTH` | string or null                                       | Names in other languages                                                                  |
| `rarity`                               | [Item rarity](../enums.md#item-rarity)               |                                                                                           |
| `category`                             | [Furniture category](../enums.md#furniture-category) |                                                                                           |
| `iconName`                             | string                                               | The game's name for the icon                                                              |
| `studentIds`                           | array of strings                                     | The students who interact with it                                                         |
| `isReleasedGlobal`                     | boolean                                              | Whether Global has the piece                                                              |
