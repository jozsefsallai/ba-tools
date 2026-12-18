# Missions

Read this before working on `/missions`, the mission API, the map images or the route solver.

`CampaignMission` holds the main story missions (drops, hexamap, turn goals) from the game files (`pnpm game-data missions` / the `sync-missions` Trigger task). `Mission` is AronaBot's own table and unrelated.

## Solver

Saving works out each mission's routes with `src/lib/missions/solver.ts` and stores them in `solutions`:

- fewest turns;
- fewest with the Hard missions' Pyroxene box;
- fewest with enough battles for the S rank star.

The rules it plays by are in its header comment, checked against the wiki's routes and the Japanese wiki's map rules (bluearchive.wikiru.jp, 任務). Replaying the wiki's turn-by-turn routes through it reproduces the enemy phases they describe in 262 of 272, and for 225 of 240 missions its all-stars route takes exactly the challenge's turns.

Solutions are only computed by the sync: after changing the solver, run the sync again.

## Where it's served

- `/missions`.
- `GET /api/v1/missions` (`list_missions`) and `GET /api/v1/missions/:label` (`get_mission`; flattened for AronaBot's mission command by `src/lib/public-api/resources/missions.server.ts`).
- `/api/missions/:label/map`, a map image, the same one the mission's OG image shows.

The sync also saves the drops to `GameItem` (see [game-data.md](game-data.md)).
