---

title: Timelines and groups
description: Skill rotations, the groups that collect them, and the raid details on both.
icon: chart-no-axes-gantt
sidebarTitle: Timelines
order: 7
---

## Timeline

A skill rotation. Returned by the `/api/v1/me/timelines` endpoints and the `..._timeline` tools, and by `GET /api/v1/timelines/:id` (`get_public_timeline`) when it's public.

| Field                              | Type                                      | Description                                                                                                                                                           |
| ---------------------------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                               | string                                    | **Read-only**                                                                                                                                                         |
| `createdAt`                        | ISO date                                  | **Read-only**                                                                                                                                                         |
| `name?`                            | string                                    |                                                                                                                                                                       |
| `autoName?`                        | boolean                                   | Whether the site keeps `name` up to date with the content. Updating `name` turns it off, unless you send this too                                                     |
| `description?`                     | string                                    | Longer explanation, in Markdown                                                                                                                                       |
| `visibility`                       | [Visibility](../enums.md#visibility)      | Defaults to your preference                                                                                                                                           |
| `showCreator`                      | boolean                                   | Whether the public page shows your name. Defaults to your preference                                                                                                  |
| `items`                            | array of [`TimelineItem`](#timelineitem)  | The rotation, in order                                                                                                                                                |
| `raid?`                            | [`RaidInfo`](#raidinfo)                   | The raid it's for. Send `null` to clear it                                                                                                                            |
| `formation?`                       | [`TimelineFormation`](#timelineformation) | The team shown with the timeline. It's the timeline's own copy, and it's public whenever the timeline is                                                              |
| `formationId?`                     | string                                    | The [formation](./formations.md#formation) of yours that `formation` is a copy of. Setting it doesn't fill in `formation`, so send both. Left out of public responses |
| `exportIncludeFormation?`          | boolean                                   | Whether exported images include the formation                                                                                                                         |
| `itemSpacing?`                     | number                                    | Space between items in pixels. Defaults to your preference                                                                                                            |
| `verticalSeparatorSize?`           | number                                    | Space that `vertical` separators add, in pixels. Defaults to your preference                                                                                          |
| `horizontalSeparatorSize?`         | number                                    | Width of `horizontal` separators in pixels. Defaults to your preference                                                                                               |
| `wrapNotes?`                       | boolean                                   | Whether long notes wrap onto new lines instead of pushing the next cards away. Defaults to your preference                                                            |
| `exportWithTransparentBackground?` | boolean                                   | Whether images are exported without a background. Defaults to your preference                                                                                         |
| `exportBackgroundColor?`           | string                                    | Hex color of exported images. Defaults to your preference                                                                                                             |
| `exportBackgroundOpacity?`         | number                                    | 0-100. Defaults to your preference                                                                                                                                    |
| `user?`                            | [`Creator`](#creator)                     | **Read-only.** Only in public responses, when `showCreator` is on                                                                                                     |

**To create one**, only `items` is required.

```json
{
  "name": "Binah opener",
  "visibility": "public",
  "items": [
    { "type": "student", "studentId": "himari", "targetId": "hina", "trigger": "3" },
    { "type": "student", "studentId": "hina", "trigger": "2:45.900", "notes": "after the shield" },
    { "type": "separator", "orientation": "vertical" },
    { "type": "text", "text": "Phase 2" }
  ]
}
```

## TimelineItem

`type` decides the other fields.

### Student items

A skill card: one use of an EX skill.

| Field             | Type             | Description                                                                                                      |
| ----------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------- |
| `type`            | string           | `student`                                                                                                        |
| `studentId`       | string           | The student using the skill                                                                                      |
| `trigger?`        | string           | When to use it, shown as a badge on the card: a cost or a battle time, like `3`, `3c`, `2:45.900` or `Cost Down` |
| `targetId?`       | string           | Id of the student the skill is aimed at                                                                          |
| `extraTargetIds?` | array of strings | More targets, for skills that hit several students. Up to 9, without repeating `targetId`                        |
| `copy?`           | boolean          | Whether it's a copied skill card, shown with a glow                                                              |
| `variantId?`      | string           | Alternate card art: the `cardVariantId` of one of the student's [EX skills](./students.md#skill)                 |
| `notes?`          | string           | A few words under the card. Can have line breaks                                                                 |
| `highlightColor?` | string           | Hex color the card glows in, like `#ef4444`                                                                      |

### Separator items

| Field         | Type   | Description                                                             |
| ------------- | ------ | ----------------------------------------------------------------------- |
| `type`        | string | `separator`                                                             |
| `orientation` | string | `vertical` starts a new row, `horizontal` adds a gap within the row     |
| `size?`       | number | Size in pixels, instead of the timeline's own size for that orientation |

### Text items

| Field  | Type   | Description                          |
| ------ | ------ | ------------------------------------ |
| `type` | string | `text`                               |
| `text` | string | A label, such as the name of a phase |

## TimelineFormation

A [`Formation`](./formations.md#formation) without `strikers` and `specials`: the team is always in `rows`, even when there's only one.

| Field              | Type                                                    | Description                                                                    |
| ------------------ | ------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `name?`            | string                                                  |                                                                                |
| `type?`            | [Formation type](../enums.md#formation-type)            |                                                                                |
| `rows`             | array of [`FormationRow`](./formations.md#formationrow) | The rows; usually one                                                          |
| `rowGap?`          | number                                                  | Space between rows in pixels. Defaults to your preference                      |
| `displayOverline?` | boolean                                                 | Whether to draw the colored line above the groups. Defaults to your preference |
| `noDisplayRole?`   | boolean                                                 | Whether to hide the role icon on the cards. Defaults to your preference        |
| `groupsVertical?`  | boolean                                                 | Whether to stack the groups in a row vertically. Defaults to your preference   |

When you update a timeline's `formation`, the fields you leave out of it keep their values.

## RaidInfo

Which raid a timeline or group is for.

| Field           | Type                                              | Description                                                                                                                                                                                                                                          |
| --------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `type`          | [Raid type](../enums.md#raid-type)                | Always required                                                                                                                                                                                                                                      |
| `boss?`         | string                                            | A boss of that `type`: a [raid boss](../enums.md#raid-boss), a [Final Restriction Release boss](../enums.md#final-restriction-release-boss), a [drill type](../enums.md#drill-type) or an [Allied Operation boss](../enums.md#allied-operation-boss) |
| `defenseTypes?` | array of [Defense type](../enums.md#defense-type) | Armor types. Colors are accepted when sending                                                                                                                                                                                                        |
| `terrains?`     | array of [Terrain](../enums.md#terrain)           |                                                                                                                                                                                                                                                      |
| `difficulty?`   | [Raid difficulty](../enums.md#raid-difficulty)    | For `Raid`, and for `EliminateRaid` on timelines only                                                                                                                                                                                                |
| `floor?`        | number                                            | 1-124. Only for `MultiFloorRaid` on timelines, not on groups                                                                                                                                                                                         |
| `season?`       | [`RaidSeason`](#raidseason)                       | The specific run of the raid                                                                                                                                                                                                                         |

A `boss`, `difficulty` or `floor` that doesn't fit is rejected with `400`.

## RaidSeason

| Field       | Type     | Description                                                    |
| ----------- | -------- | -------------------------------------------------------------- |
| `id`        | string   | The `id` of the raid in the [roadmap](./roadmap.md#raid-items) |
| `startDate` | ISO date |                                                                |
| `endDate`   | ISO date |                                                                |

## TimelineGroup

An ordered collection of timelines. Returned by the `/api/v1/me/timeline-groups` endpoints and the `..._timeline_group` tools, and by `GET /api/v1/timeline-groups/:id` (`get_public_timeline_group`) when it's public.

| Field           | Type                                                  | Description                                                                                                                                                                                                                            |
| --------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`            | string                                                | **Read-only**                                                                                                                                                                                                                          |
| `createdAt`     | ISO date                                              | **Read-only**                                                                                                                                                                                                                          |
| `name`          | string                                                |                                                                                                                                                                                                                                        |
| `autoName?`     | boolean                                               | Whether the site keeps `name` up to date with the content. Updating `name` turns it off, unless you send this too                                                                                                                      |
| `description?`  | string                                                | Longer explanation, in Markdown                                                                                                                                                                                                        |
| `visibility`    | [Visibility](../enums.md#visibility)                  |                                                                                                                                                                                                                                        |
| `showCreator?`  | boolean                                               | Whether the public page shows your name                                                                                                                                                                                                |
| `raid?`         | [`RaidInfo`](#raidinfo)                               | The raid it's for. Send `null` to clear it                                                                                                                                                                                             |
| `inferredRaid?` | [`RaidInfo`](#raidinfo)                               | **Read-only.** Details worked out from the timelines, for the fields that `raid` leaves empty: the values they all agree on, and all of their `defenseTypes` and `terrains`. Missing when they don't share a raid type, and from lists |
| `timelines`     | array of [`Timeline`](#timeline), or array of strings | See below                                                                                                                                                                                                                              |
| `user?`         | [`Creator`](#creator)                                 | **Read-only.** Only in public responses, when `showCreator` is on                                                                                                                                                                      |

`timelines` depends on where the group comes from:

| Response                         | `timelines`                              |
| -------------------------------- | ---------------------------------------- |
| Listing your groups              | Only the timelines' ids                  |
| Getting or changing one of yours | Full timelines                           |
| Getting a public group           | Full timelines, without the private ones |

**To create one**, send `name` and `visibility`. A new group is always empty and doesn't accept `timelines`: add them by updating it with a list of your timelines' ids, in order.

## Creator

| Field      | Type   | Description         |
| ---------- | ------ | ------------------- |
| `username` | string |                     |
| `name?`    | string | Display name        |
| `avatar?`  | string | URL of their avatar |
