# PVP

Read this before working on PVP logs, season statistics or combat report recognition.

## Opponent names

PVP opponent names that aren't in the name cache are read from the combat report's name crop by Claude Haiku 5.5 (`src/lib/pvp/server/name-recognition.ts`, needs `ANTHROPIC_API_KEY`). Unset means those names come back unresolved.

## Season statistics

`/pvp/[seasonId]/statistics` has its tabs as subpages sharing one layout.

**Your own matches.** The layout reads the season's matches once, with one-shot queries instead of a subscription (`useSeasonMatches`, `pvp.listMatchesForStatistics`: 2000 per page, about a full season of daily matches, since each page is another round trip). Every number is worked out from them in the browser (`statistics/_lib/`), so tabs and date ranges cost nothing. **Don't store per-season totals:** updating them on each saved match would cost more than these reads.

**Everyone's usage.** "Everyone" on the Students tab is one document per game season (`pvpStatsStudentUsage`, `pvpStats.getStudentUsage`) counted from the public statistics. The 12-hour refresh counts every aggregate once in its rankings pass (until `studentUsageReady`), then only adds the changes of each batch. To count from scratch, unset `studentUsageReady` on `pvpStatsStatus`, which also hides it until it's done.

**Unknown students.** The refresh leaves out matches with students that don't exist (`pvpStatsRefresh.studentIds`, read from `/api/students` when a run starts). Saving one isn't blocked in Convex, whose list can miss new students, only in the API and MCP (`requireKnownStudents`).

**Hidden teams.** The Hidden teams tab groups attacked defenses by what high-ranked opponents show (first Striker and both Specials, in either order): the teams behind it, the hidden Strikers and the attack teams that won (`getHiddenTeamsReport`, `convex/lib/pvpHiddenTeams.ts`, shared by the browser and Convex). "Everyone's battles" there is `pvpStats.getHiddenTeams`, which reads every public aggregate of that combination (up to a few MB), so it's only called when picked, and as a one-shot query: a subscription would read it again with every batch of a refresh.
