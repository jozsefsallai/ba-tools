import { type ObjectType, v } from "convex/values";
import { isValidFriendCode } from "@/lib/friend-code";
import { query } from "~convex/server";
import { authenticatedMutation, authenticatedQuery } from "./lib/auth";
import { invalid, notFound } from "./lib/errors";
import {
  type AuthenticatedMutationCtx,
  assertIdentityUnchanged,
  assertRosterAddress,
  findRosterByFriendCode,
  identityForNewRecord,
  moveToGameAccount,
  updateGameAccount,
} from "./lib/gameAccounts";
import { getOwnDoc } from "./lib/ownership";
import {
  gameAccountChange,
  rosterCreateArgs,
  rosterUpdateArgs,
} from "./lib/validators";
import { gameServer as gameServerValidator } from "./schema";

type NewRoster = ObjectType<typeof rosterCreateArgs>;

async function resolveNewRoster(
  ctx: AuthenticatedMutationCtx,
  { gameAccountId, name, gameServer, friendCode, studentRepId }: NewRoster,
) {
  if (!gameAccountId) {
    if (gameServer === undefined || friendCode === undefined) {
      throw invalid(
        "Send `gameAccountId`, or both `gameServer` and `friendCode`.",
      );
    }

    return {
      name,
      gameServer,
      friendCode,
      studentRepId,
    };
  }

  const account = await identityForNewRecord(ctx, "roster", gameAccountId);

  if (
    friendCode !== undefined &&
    account.friendCode !== undefined &&
    friendCode !== account.friendCode
  ) {
    throw invalid(
      `"${account.name}" has another friend code. Change it on the game account.`,
    );
  }

  const filled = await updateGameAccount(ctx, account, {
    friendCode: account.friendCode ?? friendCode,
    studentRepId: account.studentRepId ?? studentRepId,
  });

  if (filled.friendCode === undefined) {
    throw invalid(
      `"${account.name}" doesn't have a friend code yet. A roster needs one.`,
    );
  }

  return {
    gameAccountId,
    name: filled.name,
    gameServer: filled.gameServer,
    friendCode: filled.friendCode,
    studentRepId: filled.studentRepId,
  };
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
      const {
        userId: _userId,
        gameAccountId: _gameAccountId,
        ...publicRoster
      } = roster;

      return publicRoster;
    }

    throw notFound("Roster not found");
  },
});

export const create = authenticatedMutation({
  args: rosterCreateArgs,
  handler: async (ctx, args) => {
    const { introduction, accountLevel, visibility } = args;

    const identity = await resolveNewRoster(ctx, args);

    await assertRosterAddress(ctx, identity.gameServer, identity.friendCode);

    return await ctx.db.insert("roster", {
      ...identity,
      userId: ctx.user._id,
      introduction,
      accountLevel,
      visibility,
      students: [],
      lastUpdated: Date.now(),
    });
  },
});

export const update = authenticatedMutation({
  args: {
    id: v.id("roster"),
    gameAccountId: gameAccountChange,
    ...rosterUpdateArgs,
  },
  handler: async (ctx, { id, gameAccountId, studentRepId, ...changes }) => {
    const roster = await moveToGameAccount(
      ctx,
      "roster",
      await getOwnDoc(ctx, id, "Roster not found"),
      gameAccountId,
    );

    assertIdentityUnchanged(
      {
        table: "roster",
        doc: roster,
      },
      {
        ...changes,
        studentRepId,
      },
    );

    if (changes.gameServer !== undefined || changes.friendCode !== undefined) {
      await assertRosterAddress(
        ctx,
        changes.gameServer ?? roster.gameServer,
        changes.friendCode ?? roster.friendCode,
        id,
      );
    }

    // Convex removes a field that's patched with `undefined`, so only the
    // fields that were sent may be in here.
    await ctx.db.patch(id, {
      ...changes,
      ...(studentRepId !== undefined && {
        studentRepId: studentRepId ?? undefined,
      }),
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
