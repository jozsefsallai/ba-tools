---

title: Calculators
description: Results of the raid score and student EXP calculators.
icon: calculator
order: 5
---

## RaidScore

Returned by `GET /api/v1/calculators/raid-score` (`calculate_raid_score`).

| Field              | Type                                           | Description                                                                                          |
| ------------------ | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `duration`         | number                                         | The boss's time limit in seconds: `180`, `240` or `270`                                              |
| `difficulty`       | [Raid difficulty](../enums.md#raid-difficulty) |                                                                                                      |
| `score`            | number                                         |                                                                                                      |
| `clearTime`        | string                                         | The time all teams spent, added up, as `min:sec.ms`                                                  |
| `clearTimeSeconds` | number                                         | The same in seconds, for calculations                                                                |
| `remainingTime`    | string or null                                 | The time left on the clock as `min:sec.ms`. `null` for several teams, or a clear over the time limit |

## StudentExp

Returned by `GET /api/v1/calculators/student-exp` (`calculate_student_exp`).

| Field             | Type   | Description                                                                                                     |
| ----------------- | ------ | --------------------------------------------------------------------------------------------------------------- |
| `fromLevel`       | number | The level the students start at                                                                                 |
| `toLevel`         | number | The level they're raised to                                                                                     |
| `students`        | number | How many students the reports are enough for                                                                    |
| `expPerStudent`   | number | The EXP one student needs                                                                                       |
| `totalExp`        | number | The EXP of all reports together                                                                                 |
| `leftoverExp`     | number | The EXP of the reports left after raising the students                                                          |
| `leftoverReports` | object | How many of each report are left: `novice` (50 EXP), `normal` (500), `advanced` (2,000) and `superior` (10,000) |

Reports are spent whole, smallest first, so a student can use a bit more EXP than they need. That's why `students` can be lower than `totalExp / expPerStudent`.
