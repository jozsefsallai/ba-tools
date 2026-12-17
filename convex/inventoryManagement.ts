import { type Infer, v } from "convex/values";
import {
  BOARD_CELLS,
  BOARD_HEIGHT,
  BOARD_WIDTH,
  MAX_ITEM_COUNT,
  MAX_ITEM_SIZE,
} from "@/app/[locale]/inventory-management/_lib/board";
import { MAX_SAVE_NAME_LENGTH } from "@/app/[locale]/inventory-management/_lib/saves";
import type { Doc } from "~convex/dataModel";
import type { MutationCtx } from "~convex/server";
import { authenticatedMutation, authenticatedQuery } from "./lib/auth";
import { invalid } from "./lib/errors";
import { type AuthenticatedCtx, getOwnDoc } from "./lib/ownership";
import { inventoryManagementSaveArgs } from "./lib/validators";
import { inventoryManagementBoard } from "./schema";

const MAX_SAVES = 100;
const ITEM_COUNT = 3;
const MAX_ROUND_INDEX = 99;
const MAX_PRESET_ID_LENGTH = 64;

const saveInput = v.object({
  ...inventoryManagementSaveArgs,
  updatedAt: v.optional(v.number()),
});

type SaveState = Pick<
  Infer<typeof saveInput>,
  "presetId" | "roundIndex" | "board"
>;

type AuthenticatedMutationCtx = MutationCtx & {
  user: Doc<"users">;
};

function assertValidName(name: string) {
  const trimmed = name.trim();

  if (!trimmed || trimmed.length > MAX_SAVE_NAME_LENGTH) {
    throw invalid(
      `Save names must be between 1 and ${MAX_SAVE_NAME_LENGTH} characters.`,
    );
  }

  return trimmed;
}

function isWholeNumberIn(value: number, min: number, max: number) {
  return Number.isInteger(value) && value >= min && value <= max;
}

function isOnBoard(x: number, y: number, width = 1, height = 1) {
  return (
    isWholeNumberIn(x, 0, BOARD_WIDTH - width) &&
    isWholeNumberIn(y, 0, BOARD_HEIGHT - height)
  );
}

function isItemSize(width: number, height: number) {
  return (
    isWholeNumberIn(width, 1, MAX_ITEM_SIZE) &&
    isWholeNumberIn(height, 1, MAX_ITEM_SIZE)
  );
}

function assertValidState({ presetId, roundIndex, board }: SaveState) {
  if (presetId !== undefined && presetId.length > MAX_PRESET_ID_LENGTH) {
    throw invalid("Unknown event preset.");
  }

  if (!isWholeNumberIn(roundIndex, 0, MAX_ROUND_INDEX)) {
    throw invalid(
      `The round must be a whole number from 1 to ${MAX_ROUND_INDEX + 1}.`,
    );
  }

  const validBoard =
    board.items.length === ITEM_COUNT &&
    board.items.every(
      (item) =>
        isItemSize(item.width, item.height) &&
        isWholeNumberIn(item.count, 0, MAX_ITEM_COUNT),
    ) &&
    board.emptyCells.every((cell) => isOnBoard(cell.x, cell.y)) &&
    board.placedItems.every(
      (placed) =>
        isItemSize(placed.width, placed.height) &&
        isOnBoard(placed.x, placed.y, placed.width, placed.height),
    ) &&
    board.emptyCells.length + board.placedItems.length <= BOARD_CELLS;

  if (!validBoard) {
    throw invalid("The board doesn't fit the inventory grid.");
  }
}

function savedTime(updatedAt: number | undefined) {
  const now = Date.now();

  if (updatedAt === undefined || !Number.isFinite(updatedAt) || updatedAt < 0) {
    return now;
  }

  return Math.min(updatedAt, now);
}

async function countSaves(ctx: AuthenticatedCtx) {
  const saves = await ctx.db
    .query("inventoryManagementSave")
    .withIndex("by_userId_updatedAt", (q) => q.eq("userId", ctx.user._id))
    .collect();

  return saves.length;
}

async function assertRoomFor(ctx: AuthenticatedCtx, added: number) {
  if ((await countSaves(ctx)) + added > MAX_SAVES) {
    throw invalid(`You can keep up to ${MAX_SAVES} saves.`);
  }
}

function insertSave(
  ctx: AuthenticatedMutationCtx,
  save: Infer<typeof saveInput>,
) {
  assertValidState(save);

  return ctx.db.insert("inventoryManagementSave", {
    userId: ctx.user._id,
    name: assertValidName(save.name),
    presetId: save.presetId,
    roundIndex: save.roundIndex,
    board: save.board,
    updatedAt: savedTime(save.updatedAt),
  });
}

export const getOwn = authenticatedQuery({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("inventoryManagementSave")
      .withIndex("by_userId_updatedAt", (q) => q.eq("userId", ctx.user._id))
      .order("desc")
      .collect();
  },
});

export const create = authenticatedMutation({
  args: inventoryManagementSaveArgs,
  handler: async (ctx, args) => {
    await assertRoomFor(ctx, 1);

    return await insertSave(ctx, args);
  },
});

export const importSaves = authenticatedMutation({
  args: {
    saves: v.array(saveInput),
  },
  handler: async (ctx, { saves }) => {
    await assertRoomFor(ctx, saves.length);

    const ids = [];

    for (const save of saves) {
      ids.push(await insertSave(ctx, save));
    }

    return ids;
  },
});

export const updateBoard = authenticatedMutation({
  args: {
    id: v.id("inventoryManagementSave"),
    presetId: v.optional(v.string()),
    roundIndex: v.number(),
    board: inventoryManagementBoard,
  },
  handler: async (ctx, { id, presetId, roundIndex, board }) => {
    await getOwnDoc(ctx, id, "Save not found");

    assertValidState({
      presetId,
      roundIndex,
      board,
    });

    await ctx.db.patch(id, {
      presetId,
      roundIndex,
      board,
      updatedAt: Date.now(),
    });
  },
});

export const rename = authenticatedMutation({
  args: {
    id: v.id("inventoryManagementSave"),
    name: v.string(),
  },
  handler: async (ctx, { id, name }) => {
    await getOwnDoc(ctx, id, "Save not found");

    await ctx.db.patch(id, {
      name: assertValidName(name),
    });
  },
});

export const remove = authenticatedMutation({
  args: {
    id: v.id("inventoryManagementSave"),
  },
  handler: async (ctx, { id }) => {
    await getOwnDoc(ctx, id, "Save not found");

    await ctx.db.delete(id);
  },
});
