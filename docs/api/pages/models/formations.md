---

title: Formations
description: Saved formations (echelons) with their rows, slots and display settings.
icon: layout-grid
order: 6
---

## Formation

One of your formations. Returned by the `/api/v1/me/formations` endpoints and the `..._formation` tools.

| Field             | Type                                         | Description                                                                                                                                |
| ----------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`              | string                                       | **Read-only**                                                                                                                              |
| `createdAt`       | ISO date                                     | **Read-only**                                                                                                                              |
| `name?`           | string                                       | Up to 100 characters                                                                                                                       |
| `type?`           | [Formation type](../enums.md#formation-type) | When missing, the site picks `normal` or `finalRestrictionRelease` from the number of slots                                                |
| `strikers`        | array of [`FormationSlot`](#formationslot)   | The first row's striker slots, in order                                                                                                    |
| `specials`        | array of [`FormationSlot`](#formationslot)   | The first row's special slots, in order                                                                                                    |
| `rows?`           | array of [`FormationRow`](#formationrow)     | Every row, the first one included, for formations with several teams. When it isn't empty, **use it instead of** `strikers` and `specials` |
| `rowGap?`         | number                                       | Space between rows in pixels. Defaults to your preference                                                                                  |
| `displayOverline` | boolean                                      | Whether to draw the colored line above the striker and special groups. Defaults to your preference                                         |
| `noDisplayRole`   | boolean                                      | Whether to hide the role icon on the cards. Defaults to your preference                                                                    |
| `groupsVertical`  | boolean                                      | Whether to stack the groups in a row vertically. Defaults to your preference                                                               |

**To create one**, send at least `strikers` and `specials`, even with `rows`: use the slots of `rows[0]`.

```json
{
  "name": "Binah Torment",
  "strikers": [
    { "studentId": "hoshino_swimsuit", "starLevel": 5, "ueLevel": 4, "starter": true },
    { "studentId": "hina" },
    {},
    {}
  ],
  "specials": [
    { "studentId": "himari", "borrowed": true },
    {}
  ]
}
```

## FormationSlot

A student's place in a formation. An empty slot is `{}`.

| Field           | Type                                                         | Description                                                                                                                                                     |
| --------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `studentId?`    | string                                                       | Student id. Leave it out for an empty slot                                                                                                                      |
| `level?`        | number                                                       | Student level shown on the card, up to 90. When you leave it out for a student who's new to the formation, they get your default level if that preference is on |
| `starLevel?`    | [Star level](../enums.md#star-level)                         |                                                                                                                                                                 |
| `ueLevel?`      | [Unique Equipment level](../enums.md#unique-equipment-level) |                                                                                                                                                                 |
| `borrowed?`     | boolean                                                      | Whether the student is borrowed from another player                                                                                                             |
| `starter?`      | boolean                                                      | Whether their skill is a starter skill, used at the start of the battle. Up to 5 per row, or 9 for Final Restriction Release                                    |
| `starterOrder?` | number                                                       | Position among the starter skills, from 1. Without it, starters go in slot order                                                                                |

## FormationRow

| Field      | Type                                       | Description                                                                    |
| ---------- | ------------------------------------------ | ------------------------------------------------------------------------------ |
| `strikers` | array of [`FormationSlot`](#formationslot) | Striker slots, in order                                                        |
| `specials` | array of [`FormationSlot`](#formationslot) | Special slots, in order                                                        |
| `tcs?`     | array of [`FormationSlot`](#formationslot) | The third slot group of a `tacticalRelay` formation. Not shown for other types |
| `label?`   | [`RowLabel`](#rowlabel)                    | Text beside the row, such as a team or phase name                              |

## RowLabel

| Field                              | Type    | Description                                 |
| ---------------------------------- | ------- | ------------------------------------------- |
| `text`                             | string  |                                             |
| `side`                             | string  | `left` or `right` of the row                |
| `fontSize?`                        | number  | In pixels                                   |
| `color?`                           | string  | Hex color, like `#ffffff`                   |
| `distance?`                        | number  | Gap between the label and the row in pixels |
| `shadowEnabled?`                   | boolean | Whether to draw a shadow behind the text    |
| `shadowColor?`                     | string  | Hex color                                   |
| `shadowOpacity?`                   | number  |                                             |
| `shadowOffsetX?`, `shadowOffsetY?` | number  | In pixels                                   |
| `shadowBlur?`, `shadowSpread?`     | number  | In pixels                                   |
