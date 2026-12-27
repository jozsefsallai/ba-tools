import { v } from "convex/values";
import type { Id } from "~convex/dataModel";
import { authenticatedMutation, authenticatedQuery } from "./lib/auth";
import { conflict, invalid } from "./lib/errors";
import {
  createGameAccount,
  describeRecord,
  type GameAccountRecord,
  getAccountRecords,
  getOwnGameAccount,
  getOwnGameAccounts,
  getOwnRecord,
  getOwnRecords,
  hasLegacyRecords,
  linkRecord,
  releaseFriendCode,
  unlinkRecord,
  updateGameAccount,
} from "./lib/gameAccounts";
import type { AuthenticatedCtx } from "./lib/ownership";
import {
  gameAccountArgs,
  gameAccountRecord,
  gameAccountUpdateArgs,
} from "./lib/validators";

const MAX_LINKED_RECORDS = 200;

async function summarize(ctx: AuthenticatedCtx, record: GameAccountRecord) {
  switch (record.table) {
    case "roster": {
      const { doc } = record;

      return {
        table: record.table,
        id: doc._id,
        name: doc.name,
        gameServer: doc.gameServer,
        friendCode: doc.friendCode,
        studentRepId: doc.studentRepId,
        studentCount: doc.students.length,
      };
    }

    case "recruitmentAccount": {
      const { doc } = record;

      return {
        table: record.table,
        id: doc._id,
        name: doc.name,
        gameServer: doc.gameServer,
        archived: doc.archived,
        pullCount: Object.values(doc.aggregates ?? {}).reduce(
          (sum, bucket) => sum + bucket.totalPulls,
          0,
        ),
      };
    }

    case "cafeAccount": {
      const { doc } = record;

      const summary = await ctx.db
        .query("cafeStatsSummary")
        .withIndex("by_cafeAccountId", (q) => q.eq("cafeAccountId", doc._id))
        .unique();

      return {
        table: record.table,
        id: doc._id,
        name: doc.name,
        gameServer: doc.gameServer,
        archived: doc.archived,
        cycleCount: (summary?.months ?? []).reduce(
          (sum, month) => sum + month.cycles,
          0,
        ),
      };
    }

    case "pvpSeason": {
      const { doc } = record;

      return {
        table: record.table,
        id: doc._id,
        name: doc.name,
        gameServer: doc.gameServer,
        archived: doc.archived,
        seasonNumber: doc.seasonNumber,
      };
    }

    case "giftInventory": {
      const { doc } = record;

      return {
        table: record.table,
        id: doc._id,
        name: doc.name,
        giftCount: doc.gifts.reduce((sum, { count }) => sum + count, 0),
      };
    }
  }
}

export const getOwn = authenticatedQuery({
  args: {},
  handler: async (ctx) => await getOwnGameAccounts(ctx),
});

export const getById = authenticatedQuery({
  args: {
    id: v.id("gameAccount"),
  },
  handler: async (ctx, { id }) => {
    const account = await getOwnGameAccount(ctx, id);
    const records = await getAccountRecords(ctx, id);

    return {
      ...account,
      records: await Promise.all(
        records.map((record) => summarize(ctx, record)),
      ),
    };
  },
});

export const hasLegacy = authenticatedQuery({
  args: {},
  handler: async (ctx) => await hasLegacyRecords(ctx),
});

export const getOverview = authenticatedQuery({
  args: {},
  handler: async (ctx) => {
    const accounts = await getOwnGameAccounts(ctx);
    const records = await getOwnRecords(ctx);

    const summaries = await Promise.all(
      records.map(async (record) => ({
        gameAccountId: record.doc.gameAccountId,
        summary: await summarize(ctx, record),
      })),
    );

    function summariesOf(gameAccountId: Id<"gameAccount"> | undefined) {
      return summaries
        .filter((record) => record.gameAccountId === gameAccountId)
        .map(({ summary }) => summary);
    }

    return {
      accounts: accounts.map((account) => ({
        ...account,
        records: summariesOf(account._id),
      })),
      legacyRecords: summariesOf(undefined),
    };
  },
});

export const create = authenticatedMutation({
  args: gameAccountArgs,
  handler: async (ctx, args) => (await createGameAccount(ctx, args))._id,
});

export const update = authenticatedMutation({
  args: {
    id: v.id("gameAccount"),
    ...gameAccountUpdateArgs,
  },
  handler: async (ctx, { id, ...changes }) => {
    await updateGameAccount(ctx, await getOwnGameAccount(ctx, id), changes);
  },
});

export const reorder = authenticatedMutation({
  args: {
    ids: v.array(v.id("gameAccount")),
  },
  handler: async (ctx, { ids }) => {
    const accounts = await getOwnGameAccounts(ctx);
    const requested = new Set(ids);

    if (
      requested.size !== ids.length ||
      requested.size !== accounts.length ||
      !accounts.every(({ _id }) => requested.has(_id))
    ) {
      throw invalid("Account order must include every game account once.");
    }

    for (const [sortOrder, id] of ids.entries()) {
      await ctx.db.patch(id, {
        sortOrder,
      });
    }
  },
});

export const destroy = authenticatedMutation({
  args: {
    id: v.id("gameAccount"),
  },
  handler: async (ctx, { id }) => {
    await getOwnGameAccount(ctx, id);

    for (const record of await getAccountRecords(ctx, id)) {
      await unlinkRecord(ctx, record);
    }

    await ctx.db.delete(id);
  },
});

export const setRecordAccount = authenticatedMutation({
  args: {
    record: gameAccountRecord,
    gameAccountId: v.union(v.id("gameAccount"), v.null()),
  },
  handler: async (ctx, { record: ref, gameAccountId }) => {
    const record = await getOwnRecord(ctx, ref);

    if (gameAccountId === null) {
      await unlinkRecord(ctx, record);

      return;
    }

    await linkRecord(ctx, record, await getOwnGameAccount(ctx, gameAccountId));
  },
});

export const createForRecord = authenticatedMutation({
  args: {
    record: gameAccountRecord,
    account: v.object(gameAccountArgs),
  },
  handler: async (ctx, { record: ref, account }) => {
    const record = await getOwnRecord(ctx, ref);

    await releaseFriendCode(ctx, record, account.gameServer);
    await linkRecord(ctx, record, await createGameAccount(ctx, account));
  },
});

export const linkRecords = authenticatedMutation({
  args: {
    links: v.array(
      v.object({
        record: gameAccountRecord,
        gameAccountId: v.id("gameAccount"),
      }),
    ),
  },
  handler: async (ctx, { links }) => {
    if (links.length > MAX_LINKED_RECORDS) {
      throw invalid(`Link at most ${MAX_LINKED_RECORDS} records at a time.`);
    }

    for (const { record: ref, gameAccountId } of links) {
      const record = await getOwnRecord(ctx, ref);
      const current = record.doc.gameAccountId;

      // It was linked in another tab in the meantime
      if (current && current !== gameAccountId) {
        throw conflict(
          `${describeRecord(record)} is already in another game account.`,
        );
      }

      await linkRecord(
        ctx,
        record,
        await getOwnGameAccount(ctx, gameAccountId),
      );
    }
  },
});
