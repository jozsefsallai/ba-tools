---

title: Students and skills
description: Student profiles, search results, skills and skill effects.
icon: graduation-cap
sidebarTitle: Students
order: 1
---

## StudentSummary

A search result. Returned as a list by `GET /api/v1/students` (`search_students`).

| Field            | Type                                           | Description                                                                             |
| ---------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------- |
| `id`             | string                                         | The student's id, like `hoshino_swimsuit`. Every `studentId` in the API is one of these |
| `devName`        | string                                         | The game's internal name, like `CH0091`                                                 |
| `name`           | string                                         | English name with the variant, like `Hoshino (Swimsuit)`                                |
| `school`         | [School](../enums.md#school)                   |                                                                                         |
| `club`           | [Club](../enums.md#club)                       |                                                                                         |
| `combatClass`    | [Combat class](../enums.md#combat-class)       | Striker or Special                                                                      |
| `combatRole`     | [Combat role](../enums.md#combat-role)         |                                                                                         |
| `combatPosition` | [Combat position](../enums.md#combat-position) |                                                                                         |
| `attackType`     | [Attack type](../enums.md#attack-type)         |                                                                                         |
| `defenseType`    | [Defense type](../enums.md#defense-type)       |                                                                                         |
| `weaponType`     | [Weapon type](../enums.md#weapon-type)         |                                                                                         |
| `rarity`         | number                                         | Initial stars, 1-3                                                                      |
| `searchTags`     | array of strings                               | Other names and nicknames the search matches, in several languages                      |
| `iconUrl`        | string                                         | Square icon                                                                             |
| `portraitUrl`    | string                                         | Portrait                                                                                |
| `matchScore?`    | number                                         | How well the student matches `q`, from 0 to 1. Only when searching with `q`             |

## Student

A full profile. Returned by `GET /api/v1/students/:id` (`get_student`). It has every field of [`StudentSummary`](#studentsummary) except `matchScore`, and these:

### Names

| Field                                 | Type   | Description                                                            |
| ------------------------------------- | ------ | ---------------------------------------------------------------------- |
| `schaleDbId`                          | number | The game's numeric id, which [SchaleDB](https://schaledb.com) uses too |
| `defaultOrder`                        | number | Position in the default roster order                                   |
| `lastName`, `firstName`               | string | English names, without the variant                                     |
| `nameJP`, `lastNameJP`, `firstNameJP` | string | Japanese names                                                         |
| `nameKR`, `lastNameKR`, `firstNameKR` | string | Korean names                                                           |
| `nameTW`, `lastNameTW`, `firstNameTW` | string | Traditional Chinese names                                              |
| `nameTH`, `lastNameTH`, `firstNameTH` | string | Thai names                                                             |

A name that isn't known in a language is an empty string.

### Profile

| Field           | Type           | Description                                                       |
| --------------- | -------------- | ----------------------------------------------------------------- |
| `age`           | string         | As the game shows it, like `17 years old`                         |
| `birthday`      | string         | As the game shows it, like `January 2nd`                          |
| `height`        | string or null | Like `145cm`                                                      |
| `introduction`  | string or null | Profile text                                                      |
| `hobbies`       | string or null |                                                                   |
| `voiceActor`    | string or null | Japanese voice actor                                              |
| `illustrator`   | string or null |                                                                   |
| `designer`      | string or null |                                                                   |
| `memorobiLevel` | number         | Bond rank that unlocks the memorial lobby, or `0` without a lobby |

### Combat

| Field                                                                         | Type                                                 | Description                                                     |
| ----------------------------------------------------------------------------- | ---------------------------------------------------- | --------------------------------------------------------------- |
| `streetBattleAdaptation`, `outdoorBattleAdaptation`, `indoorBattleAdaptation` | [Terrain adaptation](../enums.md#terrain-adaptation) | Grade on Urban, Field and Indoor terrain, 0 (D) to 5 (SS)       |
| `usesCover`                                                                   | boolean                                              | Whether the student takes cover                                 |
| `equipment`                                                                   | array of [Equipment](../enums.md#equipment)          | The kind each of the three slots takes, in order                |
| `hasBondGearJP`, `hasBondGearGlobal`, `hasBondGearCN`                         | boolean                                              | Whether the student has bond gear (a unique item) on the server |

### Stats

All numbers, before equipment, talents and skills.

| Field                          | Description                                             |
| ------------------------------ | ------------------------------------------------------- |
| `atkLevel1`, `atkLevel100`     | ATK at level 1 and 100                                  |
| `maxHPLevel1`, `maxHPLevel100` | Max HP at level 1 and 100                               |
| `defLevel1`, `defLevel100`     | DEF at level 1 and 100                                  |
| `healLevel1`, `healLevel100`   | Healing at level 1 and 100                              |
| `accuracy`                     | Accuracy                                                |
| `evasion`                      | Evasion                                                 |
| `crit`                         | CRIT                                                    |
| `critDamagePercent`            | CRIT damage in hundredths of a percent: `20000` is 200% |
| `stability`                    | Stability                                               |
| `range`                        | Normal attack range                                     |
| `sightRange`                   | Sight range                                             |
| `regenCost`                    | Cost recovery                                           |
| `ammoCount`                    | Magazine size                                           |
| `ammoCost`                     | Ammo used per attack                                    |

### Availability

Booleans, each with one field per server version: `JP`, `Global` and `CN`.

| Fields          | Description                                                        |
| --------------- | ------------------------------------------------------------------ |
| `isReleased...` | The student is out, like `isReleasedJP`                            |
| `isWelfare...`  | Given for free in an event, not recruited                          |
| `isLimited...`  | Only recruitable on limited banners. Also `true` for Fest students |
| `isFest...`     | Only recruitable on Fest banners                                   |
| `isArchive...`  | Recruitable through archive recruitment                            |

### Related data

| Field                                     | Type                                         | Description                                                                       |
| ----------------------------------------- | -------------------------------------------- | --------------------------------------------------------------------------------- |
| `baseVariantId`                           | string or null                               | The id of the student this one is a variant of, like `hoshino`                    |
| `baseVariant`                             | [`StudentVariant`](#studentvariant) or null  | The student this one is a variant of                                              |
| `variants`                                | array of [`StudentVariant`](#studentvariant) | The variants of this student. Only on the base student                            |
| `bondStories`                             | array of [`BondStory`](#bondstory)           | The relationship story, in order                                                  |
| `giftsAdored`, `giftsLoved`, `giftsLiked` | array of [`GiftPreference`](#giftpreference) | The gifts with each reaction. [`Gift`](./gifts.md#gift) has the EXP they're worth |

## StudentVariant

| Field     | Type   | Description   |
| --------- | ------ | ------------- |
| `id`      | string | Student id    |
| `devName` | string | Internal name |
| `name`    | string | English name  |

## BondStory

An episode of a student's relationship story.

| Field                                      | Type           | Description                                                                                     |
| ------------------------------------------ | -------------- | ----------------------------------------------------------------------------------------------- |
| `episode`                                  | number         | Position in the story, from 1                                                                   |
| `bondRank`                                 | number         | Bond rank the episode unlocks at                                                                |
| `title`                                    | string or null | English title. `null` when Global doesn't have the episode yet                                  |
| `titleJP`, `titleKR`, `titleTW`, `titleTH` | string or null | Titles in other languages. `titleTW` and `titleTH` are also `null` until Global has the episode |
| `isReleasedGlobal`                         | boolean        | Whether Global has the episode                                                                  |
| `unlocksMemorialLobby`                     | boolean        | Whether it unlocks the memorial lobby                                                           |
| `unlocksBondGear`                          | boolean        | Whether it unlocks the bond gear                                                                |

## GiftPreference

| Field    | Type                                   | Description                          |
| -------- | -------------------------------------- | ------------------------------------ |
| `id`     | number                                 | Gift id, for `GET /api/v1/gifts/:id` |
| `name`   | string                                 | English name                         |
| `rarity` | [Item rarity](../enums.md#item-rarity) |                                      |

## StudentSkills

A student's skills. Returned by `GET /api/v1/students/:id/skills` (`get_student_skills`).

| Field     | Type                                                               | Description                                        |
| --------- | ------------------------------------------------------------------ | -------------------------------------------------- |
| `skills`  | array of [`Skill`](#skill)                                         | The skills, in the order of `sortOrder`            |
| `effects` | object of [`SkillEffectDetails`](#skilleffectdetails) by effect id | The effects that the skills' descriptions refer to |

Texts are in the requested `locale`, or in the other one when a text isn't available in it. `isFallback` and `fallbackText` tell when that happens.

## Skill

| Field                 | Type                                     | Description                                                                                                                         |
| --------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `id`                  | string                                   | Like `hoshino:HoshinoEx01`                                                                                                          |
| `type`                | [Skill type](../enums.md#skill-type)     |                                                                                                                                     |
| `source`              | [Skill source](../enums.md#skill-source) | Where the game shows the skill                                                                                                      |
| `sortOrder`           | number                                   | Position in the list                                                                                                                |
| `name`                | string                                   |                                                                                                                                     |
| `iconUrl`             | string or null                           |                                                                                                                                     |
| `maxLevel`            | number                                   | The highest level it can be raised to. EX skills go to 5, except the few that [Mindscape Bloom](#studentengrave) raises to 6        |
| `costs`               | array of numbers                         | EX skill cost at each level: `costs[level - 1]`. `0` for other skills                                                               |
| `templates`           | array of strings                         | The description, with [markup](#skill-descriptions). There's more than one when the wording changes with the level                  |
| `levelTemplates`      | array of numbers                         | Which template each level uses: an index into `templates`                                                                           |
| `params`              | array of arrays of strings               | The values each level puts into its template                                                                                        |
| `useCondition`        | string or null                           | When the skill can be picked, for `SelectEx` skills                                                                                 |
| `effectIds`           | array of strings                         | The effects it has, as keys of `effects`                                                                                            |
| `formIndices`         | array of numbers                         | The stances it's available in, from `0`                                                                                             |
| `requiredWeaponGrade` | number                                   | Exclusive Weapon stars it needs, or `0`                                                                                             |
| `requiredGearTier`    | number                                   | Bond gear tier it needs, or `0`                                                                                                     |
| `upgradeOfId`         | string or null                           | The skill it replaces once unlocked                                                                                                 |
| `parentId`            | string or null                           | The EX card that offers it, or the skill whose tooltip shows it                                                                     |
| `cardVariantId`       | string or null                           | Set on EX skills whose card has its own art. Use it as the `variantId` of a [timeline item](./timelines.md#timelineitem) to show it |
| `isFallback`          | boolean                                  | Whether the texts are in the other language                                                                                         |
| `fallbackLevels`      | array of numbers                         | The levels whose text is only in the other language                                                                                 |

`costs`, `levelTemplates` and `params` can have more entries than `maxLevel`. Ignore the rest.

At the levels in `fallbackLevels`, the requested language doesn't have the text yet, so `templates` and `params` hold the other language's. That's the case for level 6 in English until the Global server has it.

### Skill descriptions

To get the description at a skill level, take the template `templates[levelTemplates[level - 1]]` and fill in its markup with `params[level - 1]`:

| Markup              | Replace with                                                                   |
| ------------------- | ------------------------------------------------------------------------------ |
| `{p:N}`             | Parameter `N`, from `params[level - 1][N]`                                     |
| `{e:EFFECT}...{/e}` | The text inside. It names an effect: look up `EFFECT` in `effects` for details |
| `{s:STAT}...{/s}`   | The text inside. It names a stat                                               |
| `{d:EFFECT:N}`      | The `suffix` of the effect, with parameter `N` in place of its `[0]`           |
| `{{`                | A `{`                                                                          |

For example, `Deals {p:0} of {s:AttackPower}ATK{/s} as damage` with the parameters `["435%"]` reads "Deals 435% of ATK as damage".

## StudentEngrave

A student's Mindscape Bloom, called Engrave in the game files: upgrade steps that permanently raise the student's stats. Returned by `GET /api/v1/students/:id/engrave` (`get_student_engrave`). It's only on the Japanese server so far.

| Field             | Type                                     | Description                                                                                   |
| ----------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------- |
| `unlocksExLevel6` | boolean                                  | Whether the student has step 46, which raises the EX skill to level 6. Only a few students do |
| `stages`          | array of [`EngraveStage`](#engravestage) | The three stages, in order                                                                    |
| `steps`           | array of [`EngraveStep`](#engravestep)   | The 45 or 46 steps, in the order they're taken                                                |
| `totals`          | object                                   | What all the steps add up to: their `bonuses`, `credits` and `materials`, like on a step      |
| `items`           | array of [`EngraveItem`](#engraveitem)   | The materials that the steps take                                                             |

The names in `stages`, `steps` and `items` that aren't Japanese or Korean are `null` until the Global server has them.

## EngraveStage

| Field                                          | Type                                       | Description                                                                       |
| ---------------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------- |
| `stage`                                        | [Engrave stage](../enums.md#engrave-stage) |                                                                                   |
| `name`, `nameJP`, `nameKR`, `nameTW`, `nameTH` | string or null                             | Names. `name` is the English one                                                  |
| `backgroundUrl`                                | string                                     | The scene the game shows behind the stage. The first stage's is the student's own |

## EngraveStep

| Field                                          | Type                                       | Description                                                                |
| ---------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------- |
| `step`                                         | number                                     | Position, from 1                                                           |
| `stage`                                        | [Engrave stage](../enums.md#engrave-stage) |                                                                            |
| `grade`                                        | [Engrave grade](../enums.md#engrave-grade) |                                                                            |
| `name`, `nameJP`, `nameKR`, `nameTW`, `nameTH` | string or null                             | Names. `name` is the English one                                           |
| `iconUrl`                                      | string                                     | A white icon on a transparent background                                   |
| `bonuses`                                      | array of [`EngraveBonus`](#engravebonus)   | What the step adds, on its own. Empty on step 46                           |
| `credits`                                      | number                                     | Credits it costs                                                           |
| `materials`                                    | array of objects                           | Items it costs: `itemId` (the `itemId` of an item in `items`) and `amount` |

## EngraveBonus

| Field   | Type                                     | Description                                                              |
| ------- | ---------------------------------------- | ------------------------------------------------------------------------ |
| `stat`  | [Engrave stat](../enums.md#engrave-stat) |                                                                          |
| `unit`  | string                                   | `flat` for a number that's added to the stat, `percent` for a percentage |
| `value` | number                                   | Like `37`, or `0.29` for 0.29%                                           |

A stat can have both a `flat` and a `percent` bonus.

## EngraveItem

| Field      | Type                                   | Description                                  |
| ---------- | -------------------------------------- | -------------------------------------------- |
| `itemId`   | number                                 | Item id in the game files                    |
| `name`     | string or null                         | English name                                 |
| `nameJP`   | string or null                         | Japanese name                                |
| `iconName` | string                                 | Name of the icon's texture in the game files |
| `iconUrl`  | string                                 |                                              |
| `rarity`   | [Item rarity](../enums.md#item-rarity) |                                              |

## SkillEffectDetails

| Field          | Type                                                       | Description                                      |
| -------------- | ---------------------------------------------------------- | ------------------------------------------------ |
| `id`           | string                                                     | Effect id, like `CrowdControl_StatusAdd_Stunned` |
| `category`     | [Skill effect category](../enums.md#skill-effect-category) |                                                  |
| `iconUrl`      | string or null                                             |                                                  |
| `text`         | [`SkillEffectText`](#skilleffecttext) or null              | In the requested language, when available        |
| `fallbackText` | [`SkillEffectText`](#skilleffecttext) or null              | In the other language, when available            |

## SkillEffectText

| Field         | Type           | Description                                                                   |
| ------------- | -------------- | ----------------------------------------------------------------------------- |
| `name`        | string         |                                                                               |
| `description` | string or null |                                                                               |
| `suffix`      | string or null | Text for `{d:EFFECT:N}` in descriptions, with `[0]` in place of the parameter |

## SkillEffect

An effect that students can be searched by. Returned as a list by `GET /api/v1/skill-effects` (`list_skill_effects`), the most common first.

| Field          | Type                                                       | Description                                                                                        |
| -------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `id`           | string                                                     | Goes in the `skillEffects` filter, like `Buff_StatChange_AttackPower`. Some look like `0x46c85306` |
| `category`     | [Skill effect category](../enums.md#skill-effect-category) |                                                                                                    |
| `name`         | string                                                     | In the requested `locale`                                                                          |
| `iconUrl`      | string or null                                             |                                                                                                    |
| `studentCount` | number                                                     | How many students have the effect                                                                  |
