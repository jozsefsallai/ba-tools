import { type Infer, v } from "convex/values";
import {
  clampBondExp,
  getRankProgress,
  MAX_BOND_RANK,
} from "@/lib/bond/progress";
import { favorTableMap } from "@/lib/favor-table";
import type { Id } from "~convex/dataModel";
import type { QueryCtx } from "~convex/server";
import { authenticatedMutation, authenticatedQuery } from "./lib/auth";
import { conflict, invalid } from "./lib/errors";
import {
  assertIdentityUnchanged,
  identityForNewRecord,
  moveToGameAccount,
} from "./lib/gameAccounts";
import { getOwnDoc } from "./lib/ownership";
import {
  gameAccountChange,
  giftInventoryArgs,
  giftInventoryCreateArgs,
  giftTargetCreateArgs,
  giftTargetUpdateArgs,
} from "./lib/validators";
import type { giftCount } from "./schema";

type CurrentExpInput = {
  currentExp?: number;
  currentRank?: number;
  currentRankExp?: number;
  addExp?: number;
};

function normalizeTargetGifts(gifts: Infer<typeof giftCount>[]) {
  return gifts.map(({ id, count }) => ({
    id,
    count,
    enabled: count > 0,
  }));
}

function normalizeGiftBoxCount(giftBoxCount: number) {
  return {
    giftBoxCount,
    useGiftBoxes: giftBoxCount > 0,
  };
}

function resolveCurrentExp(
  { currentExp, currentRank, currentRankExp, addExp }: CurrentExpInput,
  savedExp: number,
) {
  const byRank = currentRank !== undefined || currentRankExp !== undefined;

  const ways = [
    currentExp !== undefined,
    byRank,
    addExp !== undefined,
  ].filter(Boolean).length;

  if (ways > 1) {
    throw invalid(
      "Send only one of `currentExp`, `currentRank`/`currentRankExp` and `addExp`.",
    );
  }

  if (addExp !== undefined) {
    if (!Number.isSafeInteger(addExp)) {
      throw invalid("`addExp` must be a whole number.");
    }

    return clampBondExp(clampBondExp(savedExp) + addExp);
  }

  if (!byRank) {
    return currentExp ?? savedExp;
  }

  const rank = currentRank ?? getRankProgress(clampBondExp(savedExp)).rank;
  const rankExp = currentRankExp ?? 0;

  if (!Number.isInteger(rank) || rank < 1 || rank > MAX_BOND_RANK) {
    throw invalid(
      `\`currentRank\` must be a whole number from 1 to ${MAX_BOND_RANK}.`,
    );
  }

  const { totalExp, expToNextLevel } = favorTableMap[rank];
  const maxRankExp = rank === MAX_BOND_RANK ? 0 : expToNextLevel - 1;

  if (!Number.isInteger(rankExp) || rankExp < 0 || rankExp > maxRankExp) {
    throw invalid(
      `\`currentRankExp\` must be a whole number from 0 to ${maxRankExp} at rank ${rank}. Check that the rank is right.`,
    );
  }

  return totalExp + rankExp;
}

async function assertNoTargetForStudent(
  ctx: QueryCtx,
  giftInventoryId: Id<"giftInventory">,
  studentId: string,
) {
  const existing = await ctx.db
    .query("giftTarget")
    .withIndex("by_giftInventory", (q) =>
      q.eq("giftInventoryId", giftInventoryId),
    )
    .filter((q) => q.eq(q.field("studentId"), studentId))
    .first();

  if (existing) {
    throw conflict("Gift Target for this student already exists");
  }
}

export const getOwn = authenticatedQuery({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("giftInventory")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .collect();
  },
});

export const getOwnTargets = authenticatedQuery({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("giftTarget")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .collect();
  },
});

export const getOwnById = authenticatedQuery({
  args: {
    id: v.id("giftInventory"),
  },
  handler: async (ctx, { id }) => {
    const giftInventory = await getOwnDoc(ctx, id, "Gift Inventory not found");

    const giftTargets = await ctx.db
      .query("giftTarget")
      .withIndex("by_giftInventory", (q) => q.eq("giftInventoryId", id))
      .collect();

    return {
      inventory: giftInventory,
      targets: giftTargets,
    };
  },
});

export const createInventory = authenticatedMutation({
  args: giftInventoryCreateArgs,
  handler: async (ctx, { gameAccountId, name, gifts, giftBoxes }) => {
    const account =
      gameAccountId &&
      (await identityForNewRecord(ctx, "giftInventory", gameAccountId));

    return await ctx.db.insert("giftInventory", {
      userId: ctx.user._id,
      gameAccountId,
      name: account ? account.name : name,
      gifts: gifts ?? [],
      giftBoxes: giftBoxes ?? 0,
    });
  },
});

export const createTarget = authenticatedMutation({
  args: {
    giftInventoryId: v.id("giftInventory"),
    ...giftTargetCreateArgs,
  },
  handler: async (
    ctx,
    {
      giftInventoryId,
      studentId,
      targetExp,
      gifts,
      giftBoxCount,
      ...currentExpInput
    },
  ) => {
    await getOwnDoc(ctx, giftInventoryId, "Gift Inventory not found");
    await assertNoTargetForStudent(ctx, giftInventoryId, studentId);

    return await ctx.db.insert("giftTarget", {
      userId: ctx.user._id,
      giftInventoryId,
      studentId,
      currentExp: resolveCurrentExp(currentExpInput, 0),
      targetExp,
      gifts: gifts ? normalizeTargetGifts(gifts) : [],
      ...normalizeGiftBoxCount(giftBoxCount ?? 0),
    });
  },
});

export const updateInventory = authenticatedMutation({
  args: {
    id: v.id("giftInventory"),
    gameAccountId: gameAccountChange,
    ...giftInventoryArgs,
  },
  handler: async (ctx, { id, gameAccountId, name, gifts, giftBoxes }) => {
    const giftInventory = await moveToGameAccount(
      ctx,
      "giftInventory",
      await getOwnDoc(ctx, id, "Gift Inventory not found"),
      gameAccountId,
    );

    assertIdentityUnchanged(
      {
        table: "giftInventory",
        doc: giftInventory,
      },
      {
        name,
      },
    );

    await ctx.db.patch(id, {
      name: name ?? giftInventory.name,
      gifts: gifts ?? giftInventory.gifts,
      giftBoxes: giftBoxes ?? giftInventory.giftBoxes,
    });
  },
});

export const updateTarget = authenticatedMutation({
  args: {
    id: v.id("giftTarget"),
    ...giftTargetUpdateArgs,
  },
  handler: async (
    ctx,
    { id, studentId, targetExp, gifts, giftBoxCount, ...currentExpInput },
  ) => {
    const giftTarget = await getOwnDoc(ctx, id, "Gift Target not found");

    if (studentId !== undefined && studentId !== giftTarget.studentId) {
      await assertNoTargetForStudent(
        ctx,
        giftTarget.giftInventoryId,
        studentId,
      );
    }

    await ctx.db.patch(id, {
      studentId: studentId ?? giftTarget.studentId,
      currentExp: resolveCurrentExp(currentExpInput, giftTarget.currentExp),
      targetExp: targetExp ?? giftTarget.targetExp,
      gifts: gifts ? normalizeTargetGifts(gifts) : giftTarget.gifts,
      ...(giftBoxCount !== undefined && normalizeGiftBoxCount(giftBoxCount)),
    });
  },
});

export const destroyInventory = authenticatedMutation({
  args: {
    id: v.id("giftInventory"),
  },
  handler: async (ctx, { id }) => {
    await getOwnDoc(ctx, id, "Gift Inventory not found");

    const giftTargets = await ctx.db
      .query("giftTarget")
      .withIndex("by_giftInventory", (q) => q.eq("giftInventoryId", id))
      .collect();

    for (const target of giftTargets) {
      await ctx.db.delete(target._id);
    }

    await ctx.db.delete(id);
  },
});

export const destroyTarget = authenticatedMutation({
  args: {
    id: v.id("giftTarget"),
  },
  handler: async (ctx, { id }) => {
    await getOwnDoc(ctx, id, "Gift Target not found");
    await ctx.db.delete(id);
  },
});
