---

title: Enums
description: Every fixed set of values in the API, with what each one is called in the game.
icon: list
order: 2
---

The API uses the game's internal names for most enums, and they often differ from what players see: `Unarmed` is Special armor, `Main` is a Striker, `Outdoor` is Field. This page maps them to their in-game English names.

Values are case-sensitive, both in responses and in what you send. New values can be added when the game adds something (a school, a club, a raid boss), so handle ones you don't recognize.

The [MCP server](./mcp.md#labels) puts the in-game name next to most of these values for you.

## Students

### School

| Value         | In game                     |
| ------------- | --------------------------- |
| `Abydos`      | Abydos High School          |
| `Arius`       | Arius Satellite School      |
| `Gehenna`     | Gehenna Academy             |
| `Hyakkiyako`  | Allied Hyakkiyako Academy   |
| `Millennium`  | Millennium Science School   |
| `RedWinter`   | Red Winter Federal Academy  |
| `Shanhaijing` | Shanhaijing Academy         |
| `SRT`         | SRT Academy                 |
| `Trinity`     | Trinity General School      |
| `Valkyrie`    | Valkyrie Police School      |
| `Highlander`  | Highlander Railroad Academy |
| `WildHunt`    | Wildhunt Art Academy        |
| `Odyssey`     | Odyssey Maritime School     |
| `ETC`         | ETC                         |
| `Tokiwadai`   | Tokiwadai Middle School     |
| `Sakugawa`    | Sakugawa Middle School      |

### Club

| Value                        | In game                          |
| ---------------------------- | -------------------------------- |
| `Kohshinjo68`                | Problem Solver 68                |
| `Justice`                    | Justice Task Force               |
| `CleanNClearing`             | Cleaning & Clearing              |
| `BookClub`                   | Library Committee                |
| `Countermeasure`             | Foreclosure Task Force           |
| `Engineer`                   | Engineering Department           |
| `FoodService`                | School Lunch Club                |
| `Fuuki`                      | Prefect Team                     |
| `GourmetClub`                | Gourmet Research Society         |
| `HoukagoDessert`             | After-School Sweets Club         |
| `KnightsHospitaller`         | Remedial Knights                 |
| `MatsuriOffice`              | Festival Operations Department   |
| `Meihuayuan`                 | Plum Blossom Garden              |
| `Onmyobu`                    | Yin-Yang Club                    |
| `RemedialClass`              | Make-Up Work Club                |
| `SPTF`                       | Super Phenomenon Task Force      |
| `Shugyobu`                   | Inner Discipline Club            |
| `Endanbou`                   | Eastern Alchemy Society          |
| `TheSeminar`                 | Seminar                          |
| `TrainingClub`               | Athletics Training Club          |
| `TrinityVigilance`           | Trinity's Vigilante Crew         |
| `Veritas`                    | Veritas                          |
| `NinpoKenkyubu`              | Ninjutsu Research Club           |
| `GameDev`                    | Game Development Department      |
| `RedwinterSecretary`         | Red Winter Office                |
| `anzenkyoku`                 | Public Safety Bureau             |
| `SisterHood`                 | The Sisterhood                   |
| `Class227`                   | Spec Ops No. 227                 |
| `Emergentology`              | Medical Emergency Club           |
| `RabbitPlatoon`              | RABBIT Squad                     |
| `PandemoniumSociety`         | Pandemonium Society              |
| `AriusSqud`                  | Arius Squad                      |
| `HotSpringsDepartment`       | Hot Springs Department           |
| `TeaParty`                   | Tea Party                        |
| `PublicPeaceBureau`          | Public Peace Bureau              |
| `BlackTortoisePromenade`     | Black Tortoise Promenade         |
| `Genryumon`                  | Genryumon                        |
| `LaborParty`                 | Labor Party                      |
| `KnowledgeLiberationFront`   | Knowledge Liberation Front       |
| `Hyakkayouran`               | Hyakkaryouran Resolution Council |
| `ShinySparkleSociety`        | Sparkle Club                     |
| `AbydosStudentCouncil`       | Abydos Student Council           |
| `CentralControlCenter`       | Central Control Center           |
| `FreightLogisticsDepartment` | Freight Logistics Department     |
| `OccultClub`                 | Occult Research Society          |
| `FreeTradeCartel`            | Special Trade Department         |
| `NicomediasTroop`            | Nicomedia Troop                  |
| `PublishingDepartment`       | Publishing Department            |
| `FoxSquad`                   | FOX Squad                        |
| `DivingClub`                 | Diving Club                      |
| `Class183`                   | Spec Ops No. 183                 |
| `AssemblyOfArts`             | Assembly of Arts                 |
| `GardeningClub`              | Gardening Club                   |
| `EmptyClub`                  | None                             |

### Attack type

Players often go by the color. Where an attack type is an **input** (`GET /api/v1/students` and its MCP tool), the color works too.

| Value       | In game   | Color    |
| ----------- | --------- | -------- |
| `Explosion` | Explosive | `red`    |
| `Pierce`    | Piercing  | `yellow` |
| `Mystic`    | Mystic    | `blue`   |
| `Sonic`     | Sonic     | `purple` |
| `Chemical`  | Corrosive | `green`  |
| `Normal`    | Normal    |          |
| `Mixed`     | Mixed     |          |

`Normal` and `Mixed` have no color.

### Defense type

The armor type. Colors work here too, in the student filter and in the `defenseTypes` of [`RaidInfo`](./models/timelines.md#raidinfo). Responses always have the value, never the color.

| Value            | In game   | Color    |
| ---------------- | --------- | -------- |
| `LightArmor`     | Light     | `red`    |
| `HeavyArmor`     | Heavy     | `yellow` |
| `Unarmed`        | Special   | `blue`   |
| `ElasticArmor`   | Elastic   | `purple` |
| `CompositeArmor` | Composite | `green`  |
| `Normal`         | Normal    |          |
| `Mixed`          | Mixed     |          |

Attacks are effective against the armor of the same color.

### Combat class

| Value     | In game |
| --------- | ------- |
| `Main`    | Striker |
| `Support` | Special |

### Combat role

| Value          | In game |
| -------------- | ------- |
| `DamageDealer` | Dealer  |
| `Tanker`       | Tank    |
| `Healer`       | Healer  |
| `Supporter`    | Support |
| `Vehicle`      | T.S.    |

`T.S.` is short for Tactical Support: students who bring a vehicle.

### Combat position

| Value    | In game |
| -------- | ------- |
| `Back`   | Back    |
| `Front`  | Front   |
| `Middle` | Middle  |

### Weapon type

| Value | Weapon           |
| ----- | ---------------- |
| `SR`  | Sniper rifle     |
| `SG`  | Shotgun          |
| `AR`  | Assault rifle    |
| `MG`  | Machine gun      |
| `SMG` | Submachine gun   |
| `RG`  | Railgun          |
| `HG`  | Handgun          |
| `GL`  | Grenade launcher |
| `RL`  | Rocket launcher  |
| `FT`  | Flamethrower     |
| `MT`  | Mortar           |

### Equipment

A student has three equipment slots, and each takes one kind.

| Slot | Kinds                          |
| ---- | ------------------------------ |
| 1    | `Hat`, `Gloves` or `Shoes`     |
| 2    | `Bag`, `Badge` or `Hairpin`    |
| 3    | `Charm`, `Watch` or `Necklace` |

### Terrain

| Value     | In game |
| --------- | ------- |
| `Street`  | Urban   |
| `Outdoor` | Field   |
| `Indoor`  | Indoor  |

### Terrain adaptation

A student's `streetBattleAdaptation`, `outdoorBattleAdaptation` and `indoorBattleAdaptation` are numbers. They stand for the grades shown in the game:

| Value | Grade |
| ----- | ----- |
| `0`   | D     |
| `1`   | C     |
| `2`   | B     |
| `3`   | A     |
| `4`   | S     |
| `5`   | SS    |

### Item rarity

The rarity of gifts, furniture and mission drops: `N`, `R`, `SR` or `SSR`, lowest to highest. Students have a number of stars instead (`rarity`: 1 to 3).

## Skills

### Skill type

| Value      | Skill                                            |
| ---------- | ------------------------------------------------ |
| `EX`       | EX skill                                         |
| `Basic`    | Basic skill, and its bond gear upgrade           |
| `Enhanced` | Enhanced skill, and its Exclusive Weapon upgrade |
| `Sub`      | Sub skill                                        |

### Skill source

Where in the game a skill shows up.

| Value        | Meaning                                                        |
| ------------ | -------------------------------------------------------------- |
| `Default`    | In the student's skill list                                    |
| `Form`       | Only in a stance other than the first one                      |
| `SelectEx`   | Offered by an EX card that lets you pick one of several skills |
| `Additional` | Shown by another skill's tooltip, such as summons and riding   |

### Skill effect category

| Value          | Meaning                                                                                                          |
| -------------- | ---------------------------------------------------------------------------------------------------------------- |
| `Buff`         | Buff                                                                                                             |
| `Debuff`       | Debuff                                                                                                           |
| `CrowdControl` | Crowd control, such as stun or fear                                                                              |
| `Heal`         | Healing                                                                                                          |
| `Damage`       | Damage dealing. Only in the [`SkillEffect`](./models/students.md#skilleffect) list and the `skillEffects` filter |
| `Special`      | A state unique to a student. Only in a student's [skills](./models/students.md#studentskills)                    |
| `Glossary`     | A term the game explains in a tooltip. Only in a student's [skills](./models/students.md#studentskills)          |

### Skill slot

Used by the `skillEffects` filter of `GET /api/v1/students`.

| Value          | Skill                                                |
| -------------- | ---------------------------------------------------- |
| `EX`           | EX skill                                             |
| `Basic`        | Basic skill                                          |
| `BasicPlus`    | Basic skill after the bond gear upgrade              |
| `Enhanced`     | Enhanced skill                                       |
| `EnhancedPlus` | Enhanced skill after the Exclusive Weapon ★2 upgrade |
| `Sub`          | Sub skill                                            |

### Skill target

Used by the `skillEffects` filter of `GET /api/v1/students`.

| Value     | Reaches                                            |
| --------- | -------------------------------------------------- |
| `Self`    | The student using the skill (buffs and heals only) |
| `Single`  | One target                                         |
| `Area`    | Several targets                                    |
| `Striker` | Striker students (buffs and heals only)            |
| `Special` | Special students (buffs and heals only)            |

## Mindscape Bloom

The names are the ones in the game files, where the feature is called Engrave. The English names are ours until the Global server has it.

### Engrave stage

| Value         | Stage             | Steps    |
| ------------- | ----------------- | -------- |
| `Talent`      | Career Counseling | 1 to 15  |
| `InnerPsyche` | Self-Analysis     | 16 to 30 |
| `Inherent`    | Original Memories | 31 to 46 |

### Engrave grade

Decides the icon of a step. `KeyStone` is the last step of a stage, and step 46.

`Start`, `Normal`, `Rare`, `Unique` or `KeyStone`.

### Engrave stat

| Value                             | Raises                                                 | Unit              |
| --------------------------------- | ------------------------------------------------------ | ----------------- |
| `MaxHP`                           | Max HP                                                 | `flat`, `percent` |
| `AttackPower`                     | ATK                                                    | `flat`, `percent` |
| `DefensePower`                    | DEF                                                    | `flat`            |
| `HealPower`                       | Healing                                                | `flat`, `percent` |
| `DodgePoint`                      | Evasion                                                | `flat`            |
| `RegenCost`                       | Cost recovery                                          | `flat`            |
| `HealRate`                        | Healing boost                                          | `percent`         |
| `EnhanceExDamageRate`             | Damage dealt by the EX skill                           | `percent`         |
| `EnhanceBasicsDamageRate`         | Strong Fundamentals                                    | `percent`         |
| `ReduceResistDamagedRate`         | Reduction of damage taken from Resisted attack types   | `percent`         |
| `AddDamageRatioSynergyBulletType` | Damage dealt by allies with the same attack type       | `percent`         |
| `AddStreetTerrainFactor`          | Damage dealt on Urban terrain                          | `percent`         |
| `AddOutdoorTerrainFactor`         | Damage dealt on Field terrain                          | `percent`         |
| `AddIndoorTerrainFactor`          | Damage dealt on Indoor terrain                         | `percent`         |
| `ExtendBuffDuration`              | Buff retention                                         | `percent`         |
| `ExtendDebuffDuration`            | Debuff retention                                       | `percent`         |
| `ExtendCrowdControlDuration`      | Crowd control retention                                | `percent`         |
| `AddSummonedObstacleDamagedRatio` | Reduction of damage taken by cover the student summons | `percent`         |

## Raids

### Raid type

| Value               | In game                   |
| ------------------- | ------------------------- |
| `Raid`              | Total Assault             |
| `EliminateRaid`     | Grand Assault             |
| `MultiFloorRaid`    | Final Restriction Release |
| `TimeAttackDungeon` | Joint Firing Drill        |
| `WorldRaid`         | Allied Operation          |

The type decides which list a boss comes from: [raid bosses](#raid-boss) for `Raid` and `EliminateRaid`, [Final Restriction Release bosses](#final-restriction-release-boss) for `MultiFloorRaid`, [drill types](#drill-type) for `TimeAttackDungeon` and [Allied Operation bosses](#allied-operation-boss) for `WorldRaid`.

### Raid boss

Total Assault and Grand Assault bosses, with their time limit. The [raid score calculator](./models/calculators.md#raidscore) takes the same names in lowercase.

| Value            | In game         | Time limit         |
| ---------------- | --------------- | ------------------ |
| `Binah`          | Binah           | 3:00 (180 seconds) |
| `Chesed`         | Chesed          | 4:00 (240 seconds) |
| `ShiroKuro`      | Shiro & Kuro    | 4:00 (240 seconds) |
| `Hieronymus`     | Hieronymus      | 4:00 (240 seconds) |
| `KAITEN`         | KAITEN FX Mk.0  | 3:00 (180 seconds) |
| `Perorodzilla`   | Perorodzilla    | 4:00 (240 seconds) |
| `Hod`            | Hod             | 4:00 (240 seconds) |
| `Goz`            | Goz             | 4:00 (240 seconds) |
| `Gregorius`      | Gregorius       | 4:00 (240 seconds) |
| `Hovercraft`     | Hovercraft      | 4:00 (240 seconds) |
| `Kurokage`       | Kurokage        | 4:00 (240 seconds) |
| `Geburah`        | Geburah         | 4:00 (240 seconds) |
| `Yesod`          | Yesod           | 4:30 (270 seconds) |
| `Drumbarka`      | Drumbarka       | 4:30 (270 seconds) |
| `NightmareTrain` | Nightmare Train | 4:00 (240 seconds) |

### Final Restriction Release boss

| Value          | In game         |
| -------------- | --------------- |
| `TheFuryOfSet` | The Fury of Set |
| `Chokmah`      | Chokmah         |
| `Tiphareth`    | Tiphareth       |

### Drill type

The Joint Firing Drill types.

| Value         | In game            |
| ------------- | ------------------ |
| `Defense`     | Defense Drill      |
| `Shooting`    | Shooting Drill     |
| `Destruction` | Breakthrough Drill |
| `Escort`      | Escort Drill       |

### Allied Operation boss

| Value               | In game              |
| ------------------- | -------------------- |
| `WakamoSwimsuit`    | Wakamo (Swimsuit)    |
| `WakamoHovercraft`  | Wakamo (Hovercraft)  |
| `BinahColor`        | Binah (Color)        |
| `ChesedColor`       | Chesed (Color)       |
| `ShiroKuroColor`    | Shiro & Kuro (Color) |
| `HieronymusColor`   | Hieronymus (Color)   |
| `HodColor`          | Hod (Color)          |
| `PerorodzillaColor` | Perorodzilla (Color) |
| `ShirokoTerror`     | Shiroko*Terror       |
| `Binah`             | Binah                |
| `Chesed`            | Chesed               |
| `Hod`               | Hod                  |
| `Kether`            | Kether               |
| `Tiphareth`         | Tiphareth            |
| `Geburah`           | Geburah              |
| `Chokmah`           | Chokmah              |
| `Yesod`             | Yesod                |
| `Malkuth`           | Malkuth              |
| `Decagrammaton`     | Decagrammaton        |

### Raid difficulty

`Normal`, `Hard`, `VeryHard`, `Hardcore`, `Extreme`, `Insane`, `Torment` and `Lunatic`, easiest to hardest.

## Roadmap

### Roadmap item kind

Decides which other fields a [roadmap item](./models/roadmap.md) has.

| Value        | Item                                                                 |
| ------------ | -------------------------------------------------------------------- |
| `banner`     | Recruitment banner                                                   |
| `raid`       | Total Assault, Grand Assault, Joint Firing Drill or Allied Operation |
| `frr`        | Final Restriction Release                                            |
| `event`      | Event                                                                |
| `story`      | Story chapter                                                        |
| `bonus`      | Bonus reward campaign                                                |
| `workLog`    | Work Log                                                             |
| `battlePass` | Battle Pass                                                          |
| `etc`        | Anything else worth knowing about                                    |

### Event type

| Value       | Meaning                       |
| ----------- | ----------------------------- |
| `Initial`   | New event                     |
| `Reprint`   | Rerun                         |
| `Permanent` | Added to the permanent events |

### Story type

| Value              | In game     |
| ------------------ | ----------- |
| `Main`             | Main Story  |
| `Sub`              | Group Story |
| `Mini`             | Mini Story  |
| `SpecialOperation` | Volume EX   |

### Bonus type

What a bonus campaign multiplies the rewards of.

| Value               | In game               |
| ------------------- | --------------------- |
| `NormalMission`     | Normal Mission        |
| `HardMission`       | Hard Mission          |
| `WeekDungeon`       | Commission            |
| `WeekDungeonChaser` | Bounty                |
| `SchoolDungeon`     | Scrimmage             |
| `Schedule`          | Lesson                |
| `AccountExperience` | Account EXP           |
| `TacticalRelay`     | Virtual Aptitude Test |

## Missions

### Mission difficulty

`Normal` or `Hard`.

### Enemy grade

`Grade1`, `Grade2`, `Grade3` or `Boss`, weakest to strongest.

### Enemy behavior

An enemy's `ai` says what it does in the enemy phase.

| Value     | Meaning                                          |
| --------- | ------------------------------------------------ |
| `None`    | Stays where it is and never attacks first        |
| `Guard`   | Stays where it is, but attacks a team next to it |
| `Pursuit` | Goes after your teams                            |

### Route kind

| Value      | Route                                                                                                      |
| ---------- | ---------------------------------------------------------------------------------------------------------- |
| `fastest`  | The fewest turns, preferring routes that pick up the Pyroxene box                                          |
| `withBox`  | The fewest turns that also pick up the box. Only present when `fastest` doesn't                            |
| `allStars` | The fewest turns that also fight enough battles for the S rank star. Only present when `fastest` has fewer |

### Map direction

`upRight`, `right`, `downRight`, `downLeft`, `left` or `upLeft`, as the hex map is shown in the game.

### Drop tag

| Value        | Reward                             |
| ------------ | ---------------------------------- |
| `Default`    | Regular drop                       |
| `Rare`       | Rare drop                          |
| `FirstClear` | Reward for the first clear         |
| `ThreeStar`  | Reward for clearing with all stars |

### Parcel type

What kind of thing a drop is. Missions currently use `Item`, `Equipment` and `Currency` (Pyroxenes). The game has these other kinds, which could show up later: `None`, `Character`, `GachaGroup`, `Product`, `Shop`, `MemoryLobby`, `AccountExp`, `CharacterExp`, `FavorExp`, `TSS`, `Furniture`, `ShopRefresh`, `LocationExp`, `Recipe`, `CharacterWeapon`, `CharacterGear`, `IdCardBackground`, `Emblem`, `Sticker`, `Costume`, `PossessionCheck`, `BattlePassExp`, `SelectedCharacter`, `UnSelectedCharacter`, `ProductBattlePass`, `ProductSelect`, `SNSPost`, `ProductDailyRecord`, `StudentFrame`, `ProductStreakRecord`.

## Cafe furniture

### Furniture category

`Furnitures`, `Decorations` or `Interiors`.

## Accounts

### Game server

| Value  | Server                   | Latest PVP season | Recruitment and cafe trackers |
| ------ | ------------------------ | ----------------- | ----------------------------- |
| `JP`   | Japan                    | 12                | Yes                           |
| `KR`   | Korea                    | 11                | Yes                           |
| `TW`   | Taiwan, Hong Kong, Macao | 11                | Yes                           |
| `NA`   | North America            | 11                | Yes                           |
| `Asia` | Asia                     | 11                | Yes                           |
| `EU`   | Global (EU)              | 11                | Yes                           |
| `CN`   | China                    | 11                |                               |

`KR`, `TW`, `NA`, `Asia` and `EU` are the regions of the Global version. The recruitment and cafe trackers don't support the China server.

### Visibility

| Value     | Meaning                                                                                  |
| --------- | ---------------------------------------------------------------------------------------- |
| `private` | Only you can see it                                                                      |
| `public`  | Anyone with the link can see it, and it can be read through the shared content endpoints |

### Star level

A student's stars: a number from 1 to 5.

### Unique Equipment level

The stars of a student's Unique Equipment (Exclusive Weapon), `ueLevel`: a number from 1 to 4. Left out when the student has none.

### Borrow slot

The game mode a [roster](./models/rosters.md) features a student for.

| Value      | Game modes                                     |
| ---------- | ---------------------------------------------- |
| `raid`     | Total Assault, Grand Assault, Allied Operation |
| `jfd`      | Joint Firing Drill                             |
| `conquest` | Conquest                                       |
| `tower`    | Final Restriction Release                      |

## Formations and timelines

### Formation type

| Value                     | Rows                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------ |
| `normal`                  | Up to 4 strikers and 2 specials per row                                              |
| `finalRestrictionRelease` | Up to 6 strikers and 4 specials per row                                              |
| `tacticalRelay`           | Virtual Aptitude Test: up to 4 strikers and 2 specials per row, plus the `tcs` slots |

### Timeline item type

`student`, `separator` or `text`. See [`TimelineItem`](./models/timelines.md#timelineitem).

## PVP

### PVP season

A Tactical Challenge season number: a whole number from 1 to 12. The latest one depends on the [game server](#game-server).

### Match type

From the side of the player who recorded the match.

| Value     | Meaning                                             |
| --------- | --------------------------------------------------- |
| `attack`  | You attacked the opponent's defense                 |
| `defense` | Your defense was attacked                           |
| `both`    | Either one. Only for saved teams, never for matches |

### Match result

`win` or `loss`, from the side of the player who recorded the match.

### Team ranking order

The `sort` of `GET /api/v1/pvp/stats/teams`.

| Value         | Order                                                               |
| ------------- | ------------------------------------------------------------------- |
| `confidence`  | By `confidenceScore`, which accounts for how many battles there are |
| `winRateDesc` | Highest win rate first                                              |
| `winRateAsc`  | Lowest win rate first                                               |
| `battles`     | Most battles first                                                  |

### Attack range

The `range` of a [search slot](./models/pvp-statistics.md#searchslot): `350`, `450`, `550`, `650`, `750` or `850`.

## Recruitment

### Recruitment kind

| Value       | Meaning                                            |
| ----------- | -------------------------------------------------- |
| `permanent` | Pulls on the permanent banner                      |
| `limited`   | Pulls on limited banners, including Fest banners   |
| `mixed`     | Both. Only for sessions, never for a single pickup |

### Pickup classification

Where in the pity a pickup student came.

| Value            | Meaning                                                  |
| ---------------- | -------------------------------------------------------- |
| `beforeSoftPity` | Before charge 100                                        |
| `softWin`        | At charge 100, winning the 50/50                         |
| `afterSoftPity`  | At charge 101 to 199, after losing the 50/50             |
| `hardPity`       | At charge 200, guaranteed                                |
| `natural`        | Old name of `beforeSoftPity`, in sessions saved long ago |
| `afterSoftLoss`  | Old name of `afterSoftPity`, in sessions saved long ago  |

## Cafe tracker

### Cafe number

`1` for Cafe No. 1 or `2` for Cafe No. 2.

### Invite kind

| Value    | Ticket                         |
| -------- | ------------------------------ |
| `normal` | The regular invitation ticket  |
| `bonus`  | The purchased Bonus Invitation |

## Gift planner

### EXP source

What a [`RemainingExp`](./models/gift-planner.md#remainingexp) counts.

| Value            | Source                                | EXP each |
| ---------------- | ------------------------------------- | -------- |
| `headpats`       | Headpat in the cafe                   | 15       |
| `normalSRGifts`  | SR gift with no preference            | 20       |
| `likedSRGifts`   | Liked SR gift                         | 40       |
| `lovedSRGifts`   | Loved SR gift                         | 60       |
| `adoredSRGifts`  | Adored SR gift                        | 80       |
| `likedSSRGifts`  | SSR gift, liked or with no preference | 120      |
| `lovedSSRGifts`  | Loved SSR gift                        | 180      |
| `adoredSSRGifts` | Adored SSR gift                       | 240      |
