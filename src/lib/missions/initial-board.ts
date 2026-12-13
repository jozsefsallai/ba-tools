import type { HexCoord, MissionMapData } from "@/lib/game-data/contract";
import type { MissionSnapshot, MissionSolutions } from "@/lib/missions/solver";

export function initialBoard(
  map: MissionMapData,
  solutions: MissionSolutions,
): MissionSnapshot {
  const route = solutions.fastest ?? solutions.withBox ?? solutions.allStars;
  const start = route?.steps[0]?.start;

  if (start) {
    return {
      ...start,
      echelons: [],
    };
  }

  return {
    echelons: [],
    enemies: map.units.map((u) => ({
      x: u.x,
      y: u.y,
      entityId: u.entityId,
    })),
    hidden: startHiddenTiles(map),
    objects: map.objects.map((o) => o.entityId),
    switches: {},
  };
}

/** The tiles the map's start event hides, which later events show. */
export function startHiddenTiles(map: MissionMapData): HexCoord[] {
  return map.events
    .filter((e) => e.conditions.some((c) => c.type === "start"))
    .flatMap((e) =>
      e.commands.flatMap((c) => (c.type === "hideTiles" ? c.tiles : [])),
    );
}
