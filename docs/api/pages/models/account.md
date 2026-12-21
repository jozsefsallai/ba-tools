---

title: Profile and preferences
description: The signed-in user and their default settings.
icon: user
sidebarTitle: Profile & preferences
order: 14
---

## User

Returned by `GET /api/v1/me` (`get_me`).

| Field        | Type     | Description                                  |
| ------------ | -------- | -------------------------------------------- |
| `id`         | string   |                                              |
| `createdAt`  | ISO date | When the account was created                 |
| `externalId` | string   | The user's id at Clerk, our sign-in provider |
| `username`   | string   |                                              |
| `name?`      | string   | Display name                                 |
| `avatar?`    | string   | URL of the avatar                            |

## Preferences

Returned by `GET` and `PATCH /api/v1/me/preferences` (`get_preferences`, `update_preferences`).

| Field                | Type                                            | Description                                                      |
| -------------------- | ----------------------------------------------- | ---------------------------------------------------------------- |
| `id?`                | string                                          | **Read-only.** Missing until you change a preference             |
| `createdAt?`         | ISO date                                        | **Read-only.** Missing until you change a preference             |
| `timelineVisualizer` | [Timeline preferences](#timeline-preferences)   | Defaults for new timelines, on the site and through the API      |
| `formationDisplay`   | [Formation preferences](#formation-preferences) | Defaults for new formations, and for the formations on timelines |
| `bond?`              | [Bond preferences](#bond-preferences)           | Settings of the bond calculator                                  |
| `pvp?`               | [PVP preferences](#pvp-preferences)             | Settings of the PVP tracker                                      |

An update is merged into what's saved, group by group: `{ "pvp": { "hideEmptyAgendaDays": true } }` changes that one setting and nothing else.

A setting that's missing from a response was added after you last saved, and has its default value from the tables below.

### Timeline preferences

| Field                                    | Type                                 | Default     | Description                                                   |
| ---------------------------------------- | ------------------------------------ | ----------- | ------------------------------------------------------------- |
| `triggerAutoFocus`                       | boolean                              | `false`     | Focus the trigger field after picking a student in the editor |
| `defaultScale`                           | number                               | `1`         | Preview scale, where 1 is 100%                                |
| `defaultItemSpacing`                     | number                               | `10`        | `itemSpacing` of new timelines                                |
| `defaultVerticalSeparatorSize`           | number                               | `70`        | `verticalSeparatorSize` of new timelines                      |
| `defaultHorizontalSeparatorSize`         | number                               | `50`        | `horizontalSeparatorSize` of new timelines                    |
| `defaultWrapNotes`                       | boolean                              | `false`     | `wrapNotes` of new timelines                                  |
| `defaultExportWithTransparentBackground` | boolean                              | `true`      | `exportWithTransparentBackground` of new timelines            |
| `defaultExportBackgroundColor`           | string                               | `"#000000"` | `exportBackgroundColor` of new timelines                      |
| `defaultExportBackgroundOpacity`         | number                               | `100`       | `exportBackgroundOpacity` of new timelines, 0-100             |
| `defaultVisibility`                      | [Visibility](../enums.md#visibility) | `"private"` | `visibility` of new timelines                                 |
| `defaultShowCreator`                     | boolean                              | `false`     | `showCreator` of new timelines                                |

### Formation preferences

| Field                    | Type    | Default | Description                                            |
| ------------------------ | ------- | ------- | ------------------------------------------------------ |
| `defaultScale`           | number  | `1`     | Preview scale, where 1 is 100%                         |
| `defaultDisplayOverline` | boolean | `false` | `displayOverline` of new formations                    |
| `defaultNoDisplayRole`   | boolean | `false` | `noDisplayRole` of new formations                      |
| `defaultGroupsVertical`  | boolean | `false` | `groupsVertical` of new formations                     |
| `defaultRowGap`          | number  | `8`     | `rowGap` of new formations                             |
| `defaultLevelEnabled`    | boolean | `true`  | Whether students get `defaultLevel` when they're added |
| `defaultLevel`           | number  | `90`    | The `level` of newly added students, 1-90              |

### Bond preferences

| Field                           | Type    | Default | Description                                                                       |
| ------------------------------- | ------- | ------- | --------------------------------------------------------------------------------- |
| `autoPopulateSingleTargetGifts` | boolean | `false` | In the editor, plan all gifts of an inventory for its target when it has only one |

### PVP preferences

| Field                                 | Type    | Default | Description                             |
| ------------------------------------- | ------- | ------- | --------------------------------------- |
| `hideEmptyAgendaDays`                 | boolean | `false` | Hide days without matches in the agenda |
| `includeMatchesInStatisticsByDefault` | boolean | `false` | `includeInStatistics` of new matches    |
