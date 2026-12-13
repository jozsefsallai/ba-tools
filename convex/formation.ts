import { paginationOptsValidator } from "convex/server";
import { type ObjectType, v } from "convex/values";
import { stream } from "convex-helpers/server/stream";
import { authenticatedMutation, authenticatedQuery } from "./lib/auth";
import { invalid } from "./lib/errors";
import { getOwnDoc } from "./lib/ownership";
import { formationArgs } from "./lib/validators";
import schema from "./schema";

const MAX_NAME_LENGTH = 100;
const MAX_PAGE_SIZE = 30;

type FormationArgs = ObjectType<typeof formationArgs>;

function assertValidName(name: string | undefined) {
  if (name && name.length > MAX_NAME_LENGTH) {
    throw invalid("Echelon name must be between 1 and 100 characters");
  }
}

// Left out rather than set to undefined, which would clear them on a patch.
function optionalLayoutFields({ type, rows, rowGap }: FormationArgs) {
  return {
    ...(type !== undefined && {
      type,
    }),
    ...(rows !== undefined && {
      rows,
    }),
    ...(rowGap !== undefined && {
      rowGap,
    }),
  };
}

function formationFields(args: FormationArgs) {
  return {
    name: args.name,
    ...optionalLayoutFields(args),
    strikers: args.strikers,
    specials: args.specials,
    displayOverline: args.displayOverline ?? false,
    noDisplayRole: args.noDisplayRole ?? false,
    groupsVertical: args.groupsVertical ?? false,
  };
}

export const getOwn = authenticatedQuery({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("formation")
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
      .query("formation")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .order("desc")
      .paginate(args.paginationOpts);
  },
});

export const searchOwn = authenticatedQuery({
  args: {
    search: v.string(),
  },
  handler: async (ctx, args) => {
    const all = await ctx.db
      .query("formation")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .order("desc")
      .collect();

    const term = args.search.toLowerCase();

    return all.filter((item) => (item.name ?? "").toLowerCase().includes(term));
  },
});

export const searchOwnPaginated = authenticatedQuery({
  args: {
    search: v.optional(v.string()),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, { search, paginationOpts }) => {
    const term = search?.trim().toLowerCase();

    return await stream(ctx.db, schema)
      .query("formation")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .order("desc")
      .filterWith(async (formation) =>
        term ? (formation.name ?? "").toLowerCase().includes(term) : true,
      )
      .paginate({
        ...paginationOpts,
        numItems: Math.min(Math.max(paginationOpts.numItems, 1), MAX_PAGE_SIZE),
      });
  },
});

export const create = authenticatedMutation({
  args: formationArgs,
  handler: async (ctx, args) => {
    assertValidName(args.name);

    const id = await ctx.db.insert("formation", {
      userId: ctx.user._id,
      ...formationFields(args),
    });

    return await ctx.db.get(id);
  },
});

export const update = authenticatedMutation({
  args: {
    id: v.id("formation"),
    ...formationArgs,
  },
  handler: async (ctx, { id, ...args }) => {
    assertValidName(args.name);

    await getOwnDoc(ctx, id, "Formation not found");
    await ctx.db.patch(id, formationFields(args));

    return await ctx.db.get(id);
  },
});

export const destroy = authenticatedMutation({
  args: {
    id: v.id("formation"),
  },
  handler: async (ctx, args) => {
    await getOwnDoc(ctx, args.id, "Formation not found");
    await ctx.db.delete(args.id);

    return true;
  },
});

export const getById = authenticatedQuery({
  args: {
    id: v.id("formation"),
  },
  handler: async (ctx, { id }) => {
    return await getOwnDoc(ctx, id, "Formation not found");
  },
});
