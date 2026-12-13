type ClerkMetadataContainer = {
  publicMetadata?: unknown;
  privateMetadata?: unknown;
};

type RoleFlag = "isSuperUser" | "isMaintainer";

type RoleUser = ClerkMetadataContainer | null | undefined;

function hasFlag(metadata: unknown, flag: RoleFlag) {
  return (
    typeof metadata === "object" &&
    metadata !== null &&
    flag in metadata &&
    (metadata as Record<string, unknown>)[flag] === true
  );
}

function hasRole(user: RoleUser, flag: RoleFlag) {
  return (
    hasFlag(user?.publicMetadata, flag) || hasFlag(user?.privateMetadata, flag)
  );
}

export function isSuperUser(user: RoleUser) {
  return hasRole(user, "isSuperUser");
}

export function isMaintainer(user: RoleUser) {
  return hasRole(user, "isMaintainer");
}

// Site content: upcoming Global banners and the Global roadmap. Super users
// don't necessarily have the maintainer role, so both are checked.
export function canManageContent(user: RoleUser) {
  return isSuperUser(user) || isMaintainer(user);
}
