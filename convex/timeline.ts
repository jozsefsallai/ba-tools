import { paginationOptsValidator } from "convex/server";
import { type ObjectType, v } from "convex/values";
import { matchesRaidFilters } from "@/lib/raid-info";
import { isHighlightColor } from "@/lib/timeline-highlight";
import type { Id } from "~convex/dataModel";
import type { MutationCtx } from "~convex/server";
import { query } from "./_generated/server";
import { authenticatedMutation, authenticatedQuery } from "./lib/auth";
import { invalid, notFound } from "./lib/errors";
import { creatorOf, getOwnDoc } from "./lib/ownership";
import { assertValidRaid } from "./lib/raid";
import { raidFilters, timelineArgs } from "./lib/validators";

type TimelineArgs = ObjectType<typeof timelineArgs>;

type TimelineItem = {
  type: string;
  highlightColor?: string;
};

async function assertFormationLinkAllowed(
  ctx: MutationCtx,
  userId: Id<"users">,
  formationId: Id<"formation"> | undefined,
) {
  if (!formationId) {
    return;
  }

  const formation = await ctx.db.get(formationId);

  if (formation && formation.userId !== userId) {
    throw notFound("Formation not found");
  }
}

function assertValidHighlightColors(items: TimelineItem[]) {
  for (const { highlightColor } of items) {
    if (highlightColor !== undefined && !isHighlightColor(highlightColor)) {
      throw invalid("highlightColor must be a hex color, like #ef4444");
    }
  }
}

function assertValidTimeline(args: TimelineArgs) {
  assertValidRaid(args.raid, "timeline");
  assertValidHighlightColors(args.items);
}

function timelineFields(args: TimelineArgs) {
  return {
    name: args.name,
    description: args.description,
    visibility: args.visibility ?? "private",
    showCreator: args.showCreator ?? false,
    items: args.items,
    itemSpacing: args.itemSpacing,
    verticalSeparatorSize: args.verticalSeparatorSize,
    horizontalSeparatorSize: args.horizontalSeparatorSize,
    wrapNotes: args.wrapNotes,
    exportWithTransparentBackground: args.exportWithTransparentBackground,
    exportBackgroundColor: args.exportBackgroundColor,
    exportBackgroundOpacity: args.exportBackgroundOpacity,
    formation: args.formation,
    formationId: args.formationId,
    exportIncludeFormation: args.exportIncludeFormation,
    raid: args.raid ?? undefined,
    autoName: args.autoName,
  };
}

export const getOwn = authenticatedQuery({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("timeline")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .order("desc")
      .collect();
  },
});

export const getOwnPaginated = authenticatedQuery({
  args: {
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("timeline")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .order("desc")
      .paginate(args.paginationOpts);
  },
});

export const searchOwn = authenticatedQuery({
  args: {
    search: v.optional(v.string()),
    filters: v.optional(raidFilters),
  },
  handler: async (ctx, args) => {
    const all = await ctx.db
      .query("timeline")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .order("desc")
      .collect();

    const term = (args.search ?? "").toLowerCase();

    return all.filter(
      (item) =>
        (item.name ?? "").toLowerCase().includes(term) &&
        matchesRaidFilters(item.raid, args.filters ?? {}),
    );
  },
});

export const create = authenticatedMutation({
  args: timelineArgs,
  handler: async (ctx, args) => {
    await assertFormationLinkAllowed(ctx, ctx.user._id, args.formationId);
    assertValidTimeline(args);

    const id = await ctx.db.insert("timeline", {
      userId: ctx.user._id,
      ...timelineFields(args),
    });

    return await ctx.db.get(id);
  },
});

export const update = authenticatedMutation({
  args: {
    id: v.id("timeline"),
    ...timelineArgs,
  },
  handler: async (ctx, { id, ...args }) => {
    await assertFormationLinkAllowed(ctx, ctx.user._id, args.formationId);
    assertValidTimeline(args);

    await getOwnDoc(ctx, id, "Timeline not found.");
    await ctx.db.patch(id, timelineFields(args));

    return await ctx.db.get(id);
  },
});

export const destroy = authenticatedMutation({
  args: {
    id: v.id("timeline"),
  },
  handler: async (ctx, { id }) => {
    await getOwnDoc(ctx, id, "Timeline not found.");
    await ctx.db.delete(id);

    return true;
  },
});

export const getOwnById = authenticatedQuery({
  args: {
    id: v.id("timeline"),
  },
  handler: async (ctx, { id }) => {
    return await getOwnDoc(ctx, id, "Timeline not found");
  },
});

export const getById = query({
  args: {
    id: v.id("timeline"),
  },
  handler: async (ctx, { id }) => {
    const timeline = await ctx.db.get(id);

    if (!timeline) {
      throw notFound("Timeline not found");
    }

    const owner = await ctx.db.get(timeline.userId);

    const identity = await ctx.auth.getUserIdentity();

    if (timeline.visibility === "public") {
      const isOwn =
        identity !== null &&
        owner !== null &&
        identity.subject === owner.externalId;

      const {
        formationId: _formationId,
        userId: _userId,
        ...publicTimeline
      } = timeline;

      const visibleTimeline = isOwn ? timeline : publicTimeline;

      if (timeline.showCreator && owner) {
        return {
          ...visibleTimeline,
          user: creatorOf(owner),
          isOwn,
        };
      }

      return {
        ...visibleTimeline,
        isOwn,
      };
    }

    if (!owner || !identity || owner.externalId !== identity.subject) {
      throw notFound("Timeline not found");
    }

    if (timeline.showCreator) {
      return {
        ...timeline,
        user: creatorOf(owner),
        isOwn: true,
      };
    }

    return {
      ...timeline,
      isOwn: true,
    };
  },
});
