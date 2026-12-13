import type { PVPFormationPresetType, PVPMatchType } from "@/lib/types";

export function mergeEnemyRoles(
  roles: Set<PVPMatchType>,
  role: PVPFormationPresetType,
) {
  if (role === "both" || role === "attack") {
    roles.add("attack");
  }

  if (role === "both" || role === "defense") {
    roles.add("defense");
  }
}

export function roleFromSet(roles: Set<PVPMatchType>): PVPFormationPresetType {
  if (roles.size === 2) {
    return "both";
  }

  return roles.has("attack") ? "attack" : "defense";
}

export function latestCreationTime(
  docs: {
    _creationTime: number;
  }[],
) {
  return docs.reduce<number | undefined>(
    (latest, doc) =>
      latest === undefined || doc._creationTime > latest
        ? doc._creationTime
        : latest,
    undefined,
  );
}
