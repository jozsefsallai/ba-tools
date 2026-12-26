---

title: Conventions
description: Ids, dates, missing values, updates, pagination and caching, for every endpoint and tool.
icon: ruler
order: 1
---

These rules hold for the whole API. The [models](./models/students.md) and [enums](./enums.md) pages build on them.

## Reading the model tables

Each model page lists an object's fields in a table:

- A field with a `?`, like `name?`, can be missing from the object.
- A type with "or null" is always there, but can be `null`.
- A linked type is another object or an [enum](./enums.md).
- **Read-only** fields are set by the server. Sending them in a body is an error.

## Responses

A successful response has its result in `data`, which is an object or an array depending on the endpoint:

```json
{
  "data": {
    "id": "..."
  }
}
```

| Method                      | Status | Returns                                                                           |
| --------------------------- | ------ | --------------------------------------------------------------------------------- |
| `GET`                       | 200    | The object, or a list                                                             |
| `POST`                      | 201    | The created object, with everything the server filled in                          |
| `PATCH`, `PUT`              | 200    | The object after the change                                                       |
| `DELETE`                    | 204    | Nothing                                                                           |
| `POST .../pvp/stats/search` | 200    | A page of results. It only reads, and is a `POST` because its input is structured |

Failures have an `error` instead of `data`. See [Errors](./errors.md).

## Pagination

Lists that can grow long come in pages, and have a `pagination` object next to `data`:

```json
{
  "data": [],
  "pagination": {
    "hasMore": true,
    "nextCursor": "..."
  }
}
```

| Field        | Type           | Description                                                      |
| ------------ | -------------- | ---------------------------------------------------------------- |
| `hasMore`    | boolean        | Whether there's another page                                     |
| `nextCursor` | string or null | Send it as `cursor` to get the next page. `null` on the last one |

They take two query parameters:

| Parameter | Type   | Description                                                                 |
| --------- | ------ | --------------------------------------------------------------------------- |
| `limit`   | number | Page size, 1-100. Defaults to 50                                            |
| `cursor`  | string | The `nextCursor` of the previous page. Leave it out to start from the first |

Keep the other parameters the same from page to page, and don't build or change cursors yourself. A page can have fewer results than `limit` even when there are more, so go by `hasMore`, not by the number of results.

These are paginated: your formations, timelines, timeline groups, PVP opponents, cafe visits and cafe invites, and the PVP statistics' teams and search. Every other list comes back whole.

## Ids

| Id                                   | Looks like                         | Notes                                                                                                                                      |
| ------------------------------------ | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Student                              | `hoshino_swimsuit`                 | Every `studentId` in the API is one of these. `GET /api/v1/students/:id` also takes the game's numeric id (`10045`) and DevName (`CH0091`) |
| Gift, furniture                      | `5000`                             | A number, the same as in the game files                                                                                                    |
| Mission                              | `25-3H`                            | Area and mission number, with `H` for Hard                                                                                                 |
| Skill, skill effect, banner, roadmap | `hoshino:HoshinoEx01`              | Strings to look things up by. Don't take them apart                                                                                        |
| Your data and shared content         | `j971vw5a0tk9h7q3qxq0qvrnjx7rt2we` | Opaque strings                                                                                                                             |

## Dates and times

There are three formats, and the tables say which one a field uses:

- **ISO date**: an ISO 8601 string in UTC, like `2026-12-08T02:00:00.000Z`. Used by `createdAt`, `updatedAt` of banners, and the start and end dates of banners, roadmap items and raid seasons.
- **Unix ms**: a number, the milliseconds since 1970, like `1789074000000`. Used by everything you record a time for (PVP matches, recruitment sessions, cafe cycles) and by the other times in your data.
- **Clear time**: `min:sec.ms`, like `2:30.000`. Only used by the raid score calculator.

## Missing values

Game data always has every field, with `null` when there's nothing to show.

In your data and shared content, an optional field that isn't set is **left out**, not `null`. For example, a timeline without a description has no `description` key. The exceptions say "or null" in the tables, like the calculated `progress` of gift targets.

An empty slot in a team or formation is an empty object: `{}`.

## Creating and updating

Bodies are JSON objects. Fields that don't exist and values of the wrong type are rejected with `400`, never ignored.

`PATCH` changes only the fields you send, at the top level of the object. A field you do send **replaces** the whole value, including lists: to add a student to a roster, send the full `students` list with that student in it. There are two exceptions: each group of the [preferences](./models/account.md#preferences) and the `formation` of a [timeline](./models/timelines.md#timeline) are merged with what's saved.

A field can't be cleared by sending `null`, except where its table says so (like `raid` on timelines and groups, `removedOn` on cafe furniture, and `gameAccountId` on everything that has one). Send an empty string or list instead, where that makes sense.

### Defaults from your preferences

Creating a timeline, a formation or a PVP match fills in the settings you leave out from your [preferences](./models/account.md#preferences), just like the site's editors do. The tables mark these fields with "Defaults to your preference".

## Common fields

Everything stored for a user has these two fields. The model tables include them as well.

| Field       | Type     | Description                                                |
| ----------- | -------- | ---------------------------------------------------------- |
| `id`        | string   | **Read-only.** The id to use in paths and in other objects |
| `createdAt` | ISO date | **Read-only.** When it was created                         |

## Images

Fields ending in `Url` are ready to use and need no key. They point to `https://ba.cdn.nimblebun.works` (portraits, icons) or to the site (mission maps). Don't build image URLs from ids or `iconName`s: the paths can change.

## Caching

| Responses                                     | Cached for                                       |
| --------------------------------------------- | ------------------------------------------------ |
| Game data, calculators and PVP statistics     | 5 minutes in browsers, up to an hour on our side |
| Public timelines, timeline groups and rosters | Up to a minute on our side                       |
| Your data and the PVP statistics search       | Never                                            |

The `Cache-Control` header has the exact values.
