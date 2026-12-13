import { v } from "convex/values";
import { isValidFriendCode } from "@/lib/friend-code";
import type { Doc, Id } from "~convex/dataModel";
import { type QueryCtx, query } from "~convex/server";
import { authenticatedMutation, authenticatedQuery } from "./lib/auth";
import { conflict, invalid, notFound } from "./lib/errors";
import { getOwnDoc } from "./lib/ownership";
import { rosterCreateArgs, rosterUpdateArgs } from "./lib/validators";
import { gameServer as gameServerValidator } from "./schema";

function assertValidFriendCode(friendCode: string) {
  if (!isValidFriendCode(friendCode)) {
    throw invalid("Friend code must be exactly 8 uppercase letters (A–Z).");
  }
}

async function findRosterByFriendCode(
  ctx: QueryCtx,
  gameServer: Doc<"roster">["gameServer"],
  friendCode: string,
) {
  return await ctx.db
    .query("roster")
    .withIndex("by_gameServerAndFriendCode", (q) =>
      q.eq("gameServer", gameServer).eq("friendCode", friendCode),
    )
    .unique();
}

async function assertFriendCodeAvailable(
  ctx: QueryCtx,
  gameServer: Doc<"roster">["gameServer"],
  friendCode: string,
  rosterId?: Id<"roster">,
) {
  const existing = await findRosterByFriendCode(ctx, gameServer, friendCode);

  if (existing && existing._id !== rosterId) {
    throw conflict(
      "A roster with this game server and friend code already exists.",
    );
  }
}

export const getOwn = authenticatedQuery({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("roster")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .order("desc")
      .collect();
  },
});

export const getOwnById = authenticatedQuery({
  args: {
    id: v.id("roster"),
  },
  handler: async (ctx, { id }) => {
    return await getOwnDoc(ctx, id, "Roster not found");
  },
});

export const getByGameServerAndFriendCode = query({
  args: {
    gameServer: gameServerValidator,
    friendCode: v.string(),
  },
  handler: async (ctx, { gameServer, friendCode }) => {
    if (!isValidFriendCode(friendCode)) {
      throw notFound("Roster not found");
    }

    const roster = await findRosterByFriendCode(ctx, gameServer, friendCode);

    if (!roster) {
      throw notFound("Roster not found");
    }

    const identity = await ctx.auth.getUserIdentity();

    const user =
      identity &&
      (await ctx.db
        .query("users")
        .withIndex("by_externalId", (q) => q.eq("externalId", identity.subject))
        .first());

    if (user && roster.userId === user._id) {
      return roster;
    }

    if (roster.visibility === "public") {
      const { userId: _userId, ...publicRoster } = roster;

      return publicRoster;
    }

    throw notFound("Roster not found");
  },
});

export const create = authenticatedMutation({
  args: rosterCreateArgs,
  handler: async (
    ctx,
    {
      name,
      introduction,
      accountLevel,
      studentRepId,
      visibility,
      gameServer,
      friendCode,
    },
  ) => {
    assertValidFriendCode(friendCode);
    await assertFriendCodeAvailable(ctx, gameServer, friendCode);

    return await ctx.db.insert("roster", {
      userId: ctx.user._id,
      name,
      introduction,
      accountLevel,
      studentRepId,
      visibility,
      gameServer,
      friendCode,
      students: [],
      lastUpdated: Date.now(),
    });
  },
});

export const update = authenticatedMutation({
  args: {
    id: v.id("roster"),
    ...rosterUpdateArgs,
  },
  handler: async (
    ctx,
    {
      id,
      name,
      introduction,
      accountLevel,
      studentRepId,
      visibility,
      gameServer,
      friendCode,
      students,
    },
  ) => {
    await getOwnDoc(ctx, id, "Roster not found");

    if (friendCode !== undefined) {
      assertValidFriendCode(friendCode);
    }

    if (gameServer && friendCode) {
      await assertFriendCodeAvailable(ctx, gameServer, friendCode, id);
    }

    await ctx.db.patch(id, {
      name,
      introduction,
      accountLevel,
      studentRepId,
      visibility,
      gameServer,
      friendCode,
      students,
      lastUpdated: Date.now(),
    });

    return await ctx.db.get(id);
  },
});

export const destroy = authenticatedMutation({
  args: {
    id: v.id("roster"),
  },
  handler: async (ctx, { id }) => {
    await getOwnDoc(ctx, id, "Roster not found");
    await ctx.db.delete(id);

    return true;
  },
});
