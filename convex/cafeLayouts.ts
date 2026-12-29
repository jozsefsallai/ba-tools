import { type Infer, v } from "convex/values";
import {
  MAX_LAYOUT_PIECES,
  MAX_LAYOUT_STUDENTS,
  surfaceSize,
} from "@/lib/cafe-planner/layout";
import {
  type AccountLayoutContent,
  isSameContent,
  MAX_LAYOUT_NAME_LENGTH,
} from "@/lib/cafe-planner/saved-layout";
import type { Doc } from "./_generated/dataModel";
import { query } from "./_generated/server";
import { authenticatedMutation, authenticatedQuery } from "./lib/auth";
import { conflict, invalid, notFound } from "./lib/errors";
import { type AuthenticatedCtx, creatorOf } from "./lib/ownership";
import { cafeLayoutContent } from "./schema";

const MAX_LAYOUTS = 100;
const MAX_CLIENT_ID_LENGTH = 64;

const ROTATIONS = [
  0,
  90,
  180,
  270,
];

type LayoutBase = Infer<typeof baseValidator>;

/** What a change was made to. The id tells apart layouts that were deleted and saved again. */
const baseValidator = v.optional(
  v.object({
    docId: v.string(),
    revision: v.number(),
  }),
);

function isGameId(value: number) {
  return Number.isSafeInteger(value) && value > 0;
}

function areDistinctIds(values: number[]) {
  return values.every(isGameId) && new Set(values).size === values.length;
}

function isPieceId(value: number | null) {
  return value === null || isGameId(value);
}

function isCell(value: number, size: number) {
  return Number.isInteger(value) && value >= 0 && value < size;
}

// The furniture's sizes aren't known here, so pieces may still overlap; pages
// draw whatever they get
function assertValidContent({
  name,
  room,
  pieces,
  characterIds = [],
  disabledInteractions = [],
}: AccountLayoutContent) {
  if (!name.trim() || name.length > MAX_LAYOUT_NAME_LENGTH) {
    throw invalid(
      `Layout names must be between 1 and ${MAX_LAYOUT_NAME_LENGTH} characters.`,
    );
  }

  if (pieces.length > MAX_LAYOUT_PIECES) {
    throw invalid(`Layouts can have at most ${MAX_LAYOUT_PIECES} pieces.`);
  }

  const validRoom = [
    room.floor,
    room.wallpaper,
    room.background,
  ].every(isPieceId);

  const validPieces = pieces.every((piece) => {
    const { width, depth } = surfaceSize(piece.surface);

    return (
      isPieceId(piece.pieceId) &&
      isCell(piece.x, width) &&
      isCell(piece.y, depth) &&
      (piece.surface === "floor"
        ? ROTATIONS.includes(piece.rotation)
        : piece.rotation === 0)
    );
  });

  if (!validRoom || !validPieces) {
    throw invalid("The layout has a piece that can't be placed.");
  }

  if (characterIds.length > MAX_LAYOUT_STUDENTS) {
    throw invalid(`Layouts can have at most ${MAX_LAYOUT_STUDENTS} students.`);
  }

  if (!areDistinctIds(characterIds)) {
    throw invalid("The layout has a student that can't be placed.");
  }

  if (
    disabledInteractions.length > MAX_LAYOUT_PIECES ||
    !areDistinctIds(disabledInteractions)
  ) {
    throw invalid("The layout's turned off interactions aren't valid.");
  }
}

async function findOwn(ctx: AuthenticatedCtx, clientId: string) {
  return await ctx.db
    .query("cafeLayout")
    .withIndex("by_userId_clientId", (q) =>
      q.eq("userId", ctx.user._id).eq("clientId", clientId),
    )
    .unique();
}

function isCurrent({ _id, revision }: Doc<"cafeLayout">, known: LayoutBase) {
  return _id === known?.docId && revision === known.revision;
}

export const getOwn = authenticatedQuery({
  args: {},
  handler: async (ctx) => {
    const layouts = await ctx.db
      .query("cafeLayout")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .collect();

    return {
      userId: ctx.user._id,
      layouts,
    };
  },
});

/** Creates or replaces a layout, unless another device changed it since `base`. */
export const save = authenticatedMutation({
  args: {
    clientId: v.string(),
    base: baseValidator,
    ...cafeLayoutContent,
  },
  handler: async (ctx, { clientId, base, ...content }) => {
    assertValidContent(content);

    if (!clientId || clientId.length > MAX_CLIENT_ID_LENGTH) {
      throw invalid("The layout has no valid id.");
    }

    const saved = await findOwn(ctx, clientId);

    if (!saved) {
      const own = await ctx.db
        .query("cafeLayout")
        .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
        .collect();

      if (own.length >= MAX_LAYOUTS) {
        throw invalid(`You can save up to ${MAX_LAYOUTS} cafe layouts.`);
      }

      const id = await ctx.db.insert("cafeLayout", {
        userId: ctx.user._id,
        clientId,
        ...content,
        revision: 1,
        updatedAt: Date.now(),
      });

      return {
        id,
        revision: 1,
      };
    }

    // Saved before, but the answer never arrived
    if (isSameContent(saved, content)) {
      return {
        id: saved._id,
        revision: saved.revision,
      };
    }

    if (!isCurrent(saved, base)) {
      throw conflict("The layout was changed on another device.");
    }

    const revision = saved.revision + 1;

    await ctx.db.patch(saved._id, {
      ...content,
      revision,
      updatedAt: Date.now(),
    });

    return {
      id: saved._id,
      revision,
    };
  },
});

/** A layout that's already gone is fine, so a device can try again. */
export const remove = authenticatedMutation({
  args: {
    clientId: v.string(),
    base: baseValidator,
  },
  handler: async (ctx, { clientId, base }) => {
    const saved = await findOwn(ctx, clientId);

    if (!saved) {
      return null;
    }

    // Without a base, the device never got the answer to the layout's first save
    if (base ? !isCurrent(saved, base) : saved.revision > 1) {
      throw conflict("The layout was changed on another device.");
    }

    await ctx.db.delete(saved._id);

    return null;
  },
});

export const getById = query({
  args: {
    id: v.string(),
  },
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("cafeLayout", args.id);
    const layout = id && (await ctx.db.get(id));

    if (!layout) {
      throw notFound("Layout not found");
    }

    const owner = await ctx.db.get(layout.userId);
    const identity = await ctx.auth.getUserIdentity();

    // Deleting an account leaves its layouts behind
    if (!owner) {
      throw notFound("Layout not found");
    }

    const isOwn = identity?.subject === owner.externalId;

    if (layout.visibility !== "public" && !isOwn) {
      throw notFound("Layout not found");
    }

    return {
      name: layout.name,
      room: layout.room,
      pieces: layout.pieces,
      characterIds: layout.characterIds ?? [],
      disabledInteractions: layout.disabledInteractions ?? [],
      updatedAt: layout.updatedAt,
      // Only the owner's planner has the layout under this id
      ownId: isOwn ? layout.clientId : null,
      user: layout.showCreator ? creatorOf(owner) : null,
    };
  },
});
