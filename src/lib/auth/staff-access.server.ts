import "server-only";
import { clerkClient } from "@clerk/nextjs/server";
import { canManageContent } from "@/lib/auth/roles";

const CACHE_MS = 60_000;

type CachedAccess = {
  isStaff: boolean;
  expiresAt: number;
};

const cache = new Map<string, CachedAccess>();

function forgetExpired() {
  const now = Date.now();

  for (const [userId, { expiresAt }] of cache) {
    if (expiresAt <= now) {
      cache.delete(userId);
    }
  }
}

// The session token doesn't carry the role metadata, so it has to come from
// Clerk's API.
export async function hasStaffAccess(userId: string) {
  const cached = cache.get(userId);

  if (cached && cached.expiresAt > Date.now()) {
    return cached.isStaff;
  }

  try {
    const client = await clerkClient();
    const isStaff = canManageContent(await client.users.getUser(userId));

    forgetExpired();

    cache.set(userId, {
      isStaff,
      expiresAt: Date.now() + CACHE_MS,
    });

    return isStaff;
  } catch (err) {
    console.error("Failed to check staff access", err);

    return false;
  }
}
